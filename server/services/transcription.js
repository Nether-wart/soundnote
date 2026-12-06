import crypto from 'node:crypto'
import path from 'node:path'
import { transaction } from '../db.js'
import { nowIso } from '../utils.js'
import { recordingDetail, segmentsForRecording, touchRecording } from './recordings.js'
import { transcribeWithConnector } from './connector-client.js'

export function createTranscriptionService({ db, events, config }) {
  const runningByConnector = new Map()
  let pumpTimer = null

  function schedule() {
    if (pumpTimer) return
    pumpTimer = setTimeout(() => {
      pumpTimer = null
      pump()
    }, 15)
  }

  function failJob(job, error) {
    const message = String(error?.message || error || '转写失败').slice(0, 1500)
    db.prepare("UPDATE jobs SET status = 'failed', error = ?, finished_at = ? WHERE id = ?").run(message, nowIso(), job.id)
    db.prepare('DELETE FROM transcript_drafts WHERE job_id = ?').run(job.id)
    touchRecording(db, job.recording_id, { status: 'failed', error: message })
    // The previously committed transcript is still in the database; hand it back
    // so an open page can replace the half-finished draft text.
    events.publish(job.recording_id, 'segments', { segments: segmentsForRecording(db, job.recording_id) })
    events.publish(job.recording_id, 'status', { status: 'failed', error: message })
    events.publish(job.recording_id, 'job-error', { message })
  }

  function insertSegment(recordingId, segment, seq) {
    const createdAt = nowIso()
    const info = db
      .prepare(`
        INSERT INTO transcript_segments (recording_id, seq, start_ms, end_ms, text, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(recordingId, seq, segment.startMs, segment.endMs, segment.text, createdAt)
    return {
      id: Number(info.lastInsertRowid),
      seq,
      startMs: segment.startMs,
      endMs: segment.endMs,
      text: segment.text,
    }
  }

  function insertDraftSegment(jobId, recordingId, segment, seq) {
    db.prepare(`
      INSERT INTO transcript_drafts (job_id, recording_id, seq, start_ms, end_ms, text, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(jobId, recordingId, seq, segment.startMs, segment.endMs, segment.text, nowIso())
  }

  function draftCount(jobId) {
    return Number(db.prepare('SELECT COUNT(*) AS count FROM transcript_drafts WHERE job_id = ?').get(jobId).count)
  }

  function commitDraftSegments(jobId) {
    db.prepare(`
      INSERT INTO transcript_segments (recording_id, seq, start_ms, end_ms, text, created_at)
      SELECT recording_id, seq, start_ms, end_ms, text, created_at
      FROM transcript_drafts WHERE job_id = ? ORDER BY seq ASC
    `).run(jobId)
    db.prepare('DELETE FROM transcript_drafts WHERE job_id = ?').run(jobId)
  }

  async function runJob(job) {
    const recording = db.prepare('SELECT * FROM recordings WHERE id = ?').get(job.recording_id)
    if (!recording) {
      failJob(job, new Error('录音已被删除'))
      return
    }
    const connector = db.prepare('SELECT * FROM connectors WHERE id = ? AND user_id = ?').get(job.connector_id, recording.user_id)
    if (!connector) {
      failJob(job, new Error('连接器不存在或已被删除'))
      return
    }
    if (!connector.enabled) {
      failJob(job, new Error('连接器已停用'))
      return
    }

    db.prepare('DELETE FROM transcript_drafts WHERE job_id = ?').run(job.id)
    touchRecording(db, recording.id, {
      status: 'processing',
      error: null,
      connector_id: connector.id,
      language: connector.language || '',
    })
    events.publish(recording.id, 'status', { status: 'processing', error: null })

    const streaming = Boolean(connector.streaming)
    const collected = []
    let seq = 0

    const onSegment = async (segment) => {
      const currentSeq = seq++
      if (streaming) {
        // Draft rows stay invisible to readers until the whole job succeeds.
        insertDraftSegment(job.id, recording.id, segment, currentSeq)
        events.publish(recording.id, 'segment', {
          segment: {
            // Negative ids keep live draft segments apart from committed ones.
            id: -(currentSeq + 1),
            seq: currentSeq,
            startMs: segment.startMs,
            endMs: segment.endMs,
            text: segment.text,
          },
        })
      } else {
        collected.push(segment)
      }
    }

    try {
      const result = await transcribeWithConnector(
        connector,
        path.join(config.uploadsDir, recording.stored_name),
        {
          recordingId: recording.id,
          filename: recording.original_name || recording.stored_name,
          mimeType: recording.mime_type,
          durationMs: Number(recording.duration_ms) || 0,
          language: connector.language || '',
        },
        onSegment,
      )

      if (streaming) {
        if (!draftCount(job.id)) throw new Error('连接器没有返回任何转写内容')
        // Replace the previous transcript only now that the job has succeeded.
        transaction(() => {
          db.prepare('DELETE FROM transcript_segments WHERE recording_id = ?').run(recording.id)
          commitDraftSegments(job.id)
        })
      } else {
        if (!collected.length) throw new Error('连接器没有返回任何转写内容')
        const inserted = transaction(() => {
          db.prepare('DELETE FROM transcript_segments WHERE recording_id = ?').run(recording.id)
          return collected.map((segment, index) => insertSegment(recording.id, segment, index))
        })
        events.publish(recording.id, 'segments', { segments: inserted })
      }

      const durationMs = Number(result.durationMs) > 0 ? Math.round(Number(result.durationMs)) : Number(recording.duration_ms) || 0
      touchRecording(db, recording.id, {
        status: 'completed',
        error: null,
        language: result.language || connector.language || '',
        transcribed_at: nowIso(),
        duration_ms: durationMs,
      })
      db.prepare("UPDATE jobs SET status = 'done', error = NULL, finished_at = ? WHERE id = ?").run(nowIso(), job.id)
      events.publish(recording.id, 'done', { recording: recordingDetail(db, recording.id, recording.user_id) })
    } catch (error) {
      failJob(job, error)
    }
  }

  function pump() {
    const jobs = db
      .prepare(`
        SELECT j.*, c.max_concurrency AS max_concurrency, c.enabled AS connector_enabled
        FROM jobs j
        LEFT JOIN connectors c ON c.id = j.connector_id
        WHERE j.status = 'queued'
        ORDER BY j.created_at ASC
      `)
      .all()

    for (const job of jobs) {
      const maxConcurrency = Math.max(1, Number(job.max_concurrency) || 1)
      const running = runningByConnector.get(job.connector_id) || 0
      if (running >= maxConcurrency) continue

      const claim = db
        .prepare("UPDATE jobs SET status = 'running', started_at = ? WHERE id = ? AND status = 'queued'")
        .run(nowIso(), job.id)
      if (Number(claim.changes) === 0) continue

      runningByConnector.set(job.connector_id, running + 1)
      runJob(job)
        .catch((error) => failJob(job, error))
        .finally(() => {
          const left = (runningByConnector.get(job.connector_id) || 1) - 1
          if (left <= 0) runningByConnector.delete(job.connector_id)
          else runningByConnector.set(job.connector_id, left)
          schedule()
        })
    }
  }

  function enqueue(recordingId, connectorId, userId) {
    const active = db
      .prepare("SELECT id FROM jobs WHERE recording_id = ? AND status IN ('queued', 'running') LIMIT 1")
      .get(recordingId)
    if (active) return { active: true, jobId: active.id }

    const jobId = crypto.randomUUID()
    const createdAt = nowIso()
    transaction(() => {
      db.prepare('INSERT INTO jobs (id, recording_id, connector_id, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
        jobId,
        recordingId,
        connectorId,
        'queued',
        createdAt,
      )
      touchRecording(db, recordingId, { status: 'queued', error: null, connector_id: connectorId })
    })
    events.publish(recordingId, 'status', { status: 'queued', error: null })
    schedule()
    return { active: false, jobId }
  }

  function activeJob(recordingId) {
    return (
      db
        .prepare("SELECT id, status FROM jobs WHERE recording_id = ? AND status IN ('queued', 'running') ORDER BY created_at DESC LIMIT 1")
        .get(recordingId) || null
    )
  }

  // Resume any jobs left in the queue after a restart.
  schedule()

  return { enqueue, activeJob, schedule }
}
