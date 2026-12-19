import path from 'node:path'
import { HttpError, nowIso } from '../utils.js'
import { tagsForRecording, tagsForRecordings } from './tags.js'

export const STARRED_GROUP_ID = 'starred'
export const STARRED_GROUP = {
  id: STARRED_GROUP_ID,
  name: '星标',
  color: '#eab308',
  createdAt: '',
  special: true,
}

export function serializeConnector(row, { includeToken = false } = {}) {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    method: row.method,
    authType: row.auth_type,
    authHeader: row.auth_header || '',
    authTokenSet: Boolean(row.auth_token),
    ...(includeToken ? { authToken: row.auth_token || '' } : {}),
    streaming: Boolean(row.streaming),
    maxConcurrency: Number(row.max_concurrency),
    recommendedConcurrency: Number(row.recommended_concurrency),
    language: row.language || '',
    enabled: Boolean(row.enabled),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function groupsForRecordings(db, recordingIds) {
  const map = new Map()
  if (!recordingIds.length) return map
  const placeholders = recordingIds.map(() => '?').join(',')
  const rows = db
    .prepare(`
      SELECT rg.recording_id AS recordingId, g.id, g.name, g.color, g.created_at AS createdAt
      FROM recording_groups rg
      JOIN groups g ON g.id = rg.group_id
      WHERE rg.recording_id IN (${placeholders})
      ORDER BY g.created_at ASC
    `)
    .all(...recordingIds)
  for (const row of rows) {
    if (!map.has(row.recordingId)) map.set(row.recordingId, [])
    map.get(row.recordingId).push({
      id: row.id,
      name: row.name,
      color: row.color,
      createdAt: row.createdAt,
    })
  }
  return map
}

function segmentsForRecordings(db, recordingIds, limitPerRecording = 2) {
  const map = new Map()
  if (!recordingIds.length) return map
  const placeholders = recordingIds.map(() => '?').join(',')
  const rows = db
    .prepare(`
      SELECT id, recording_id AS recordingId, seq, start_ms AS startMs, end_ms AS endMs, text
      FROM transcript_segments
      WHERE recording_id IN (${placeholders})
      ORDER BY recording_id ASC, seq ASC
    `)
    .all(...recordingIds)
  for (const row of rows) {
    if (!map.has(row.recordingId)) map.set(row.recordingId, [])
    const list = map.get(row.recordingId)
    if (list.length < limitPerRecording) {
      list.push({
        id: Number(row.id),
        seq: Number(row.seq),
        startMs: Number(row.startMs),
        endMs: Number(row.endMs),
        text: row.text,
      })
    }
  }
  return map
}

function segmentCounts(db, recordingIds) {
  const map = new Map()
  if (!recordingIds.length) return map
  const placeholders = recordingIds.map(() => '?').join(',')
  const rows = db
    .prepare(`
      SELECT recording_id AS recordingId, COUNT(*) AS count
      FROM transcript_segments
      WHERE recording_id IN (${placeholders})
      GROUP BY recording_id
    `)
    .all(...recordingIds)
  for (const row of rows) map.set(row.recordingId, Number(row.count))
  return map
}

export function baseRecording(row) {
  return {
    id: row.id,
    title: row.title,
    originalName: row.original_name || '',
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    durationMs: Number(row.duration_ms),
    recordedAt: row.recorded_at,
    recordedDate: row.recorded_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status: row.status,
    error: row.error || null,
    language: row.language || '',
    transcribedAt: row.transcribed_at || null,
    audioUrl: `/api/recordings/${row.id}/audio`,
    starred: Boolean(row.starred),
  }
}

export function listRecordings(db, ownerId, filters = {}) {
  const { date, groupId, status, limit = 100, offset = 0 } = filters
  const where = ['r.user_id = ?']
  const params = [ownerId]
  if (date) {
    where.push('r.recorded_date = ?')
    params.push(date)
  }
  if (groupId === STARRED_GROUP_ID) {
    where.push('r.starred = 1')
  } else if (groupId) {
    where.push('EXISTS (SELECT 1 FROM recording_groups rg WHERE rg.recording_id = r.id AND rg.group_id = ?)')
    params.push(groupId)
  }
  if (filters.starred !== undefined) {
    where.push('r.starred = ?')
    params.push(filters.starred ? 1 : 0)
  }
  if (filters.minDurationMs !== undefined) {
    where.push('r.duration_ms >= ?')
    params.push(filters.minDurationMs)
  }
  if (filters.maxDurationMs !== undefined) {
    where.push('r.duration_ms <= ?')
    params.push(filters.maxDurationMs)
  }
  if (status) {
    where.push('r.status = ?')
    params.push(status)
  }
  const whereSql = where.join(' AND ')
  const total = db.prepare(`SELECT COUNT(*) AS count FROM recordings r WHERE ${whereSql}`).get(...params).count
  const rows = db
    .prepare(`
      SELECT r.*, c.name AS connector_name, c.streaming AS connector_streaming
      FROM recordings r
      LEFT JOIN connectors c ON c.id = r.connector_id
      WHERE ${whereSql}
      ORDER BY r.recorded_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, limit, offset)
  const ids = rows.map((row) => row.id)
  const groupsMap = groupsForRecordings(db, ids)
  const previewMap = segmentsForRecordings(db, ids, 2)
  const countsMap = segmentCounts(db, ids)
  const tagsMap = tagsForRecordings(db, ids)
  return {
    total: Number(total),
    items: rows.map((row) => ({
      ...baseRecording(row),
      connector: row.connector_id
        ? { id: row.connector_id, name: row.connector_name, streaming: Boolean(row.connector_streaming) }
        : null,
      groups: groupsMap.get(row.id) || [],
      preview: previewMap.get(row.id) || [],
      segmentCount: countsMap.get(row.id) || 0,
      tags: tagsMap.get(row.id) || [],
    })),
  }
}

export function segmentsForRecording(db, recordingId) {
  return db
    .prepare(`
      SELECT id, seq, start_ms AS startMs, end_ms AS endMs, text
      FROM transcript_segments WHERE recording_id = ? ORDER BY seq ASC
    `)
    .all(recordingId)
    .map((segment) => ({
      id: Number(segment.id),
      seq: Number(segment.seq),
      startMs: Number(segment.startMs),
      endMs: Number(segment.endMs),
      text: segment.text,
    }))
}

function draftSegmentsForRecording(db, recordingId) {
  return db
    .prepare(`
      SELECT seq, start_ms AS startMs, end_ms AS endMs, text
      FROM transcript_drafts WHERE recording_id = ? ORDER BY seq ASC
    `)
    .all(recordingId)
    .map((segment) => ({
      // Same negative ids as the live `segment` events so the client dedupes.
      id: -(Number(segment.seq) + 1),
      seq: Number(segment.seq),
      startMs: Number(segment.startMs),
      endMs: Number(segment.endMs),
      text: segment.text,
    }))
}

export function recordingDetail(db, recordingId, ownerId) {
  const row = db
    .prepare(`
      SELECT r.*, c.name AS connector_name, c.streaming AS connector_streaming,
             c.max_concurrency AS connector_max_concurrency
      FROM recordings r
      LEFT JOIN connectors c ON c.id = r.connector_id
      WHERE r.id = ? AND r.user_id = ?
    `)
    .get(recordingId, ownerId)
  if (!row) return null
  // While a (re-)transcription is running, the committed transcript stays in
  // the database as a fallback. Live draft segments are returned instead so a
  // page reload, initial open or SSE reconnect resumes the streamed transcript
  // with the same negative ids the live events use. If the job fails the server
  // pushes the committed segments back.
  const inProgress = row.status === 'queued' || row.status === 'processing'
  const segments = inProgress
    ? draftSegmentsForRecording(db, recordingId)
    : segmentsForRecording(db, recordingId)
  return {
    ...baseRecording(row),
    connector: row.connector_id
      ? {
          id: row.connector_id,
          name: row.connector_name,
          streaming: Boolean(row.connector_streaming),
          maxConcurrency: Number(row.connector_max_concurrency || 1),
        }
      : null,
    groups: groupsForRecordings(db, [recordingId]).get(recordingId) || [],
    segments,
    segmentCount: segments.length,
    tags: tagsForRecording(db, recordingId),
  }
}

export function setRecordingGroups(db, recordingId, ownerId, groupIds) {
  if (!Array.isArray(groupIds)) return
  const unique = [
    ...new Set(
      groupIds.filter((id) => typeof id === 'string' && id && id !== STARRED_GROUP_ID),
    ),
  ]
  if (unique.length) {
    const placeholders = unique.map(() => '?').join(',')
    const found = db
      .prepare(`SELECT id FROM groups WHERE user_id = ? AND id IN (${placeholders})`)
      .all(ownerId, ...unique)
    if (found.length !== unique.length) {
      throw new HttpError(400, '包含无效的分组', 'INVALID_GROUP')
    }
  }
  db.prepare('DELETE FROM recording_groups WHERE recording_id = ?').run(recordingId)
  const insert = db.prepare('INSERT INTO recording_groups (recording_id, group_id) VALUES (?, ?)')
  for (const groupId of unique) insert.run(recordingId, groupId)
}

export function listGroups(db, ownerId) {
  const rows = db
    .prepare(`
      SELECT g.id, g.name, g.color, g.created_at AS createdAt,
             COUNT(rg.recording_id) AS recordingCount
      FROM groups g
      LEFT JOIN recording_groups rg ON rg.group_id = g.id
      WHERE g.user_id = ?
      GROUP BY g.id
      ORDER BY g.created_at ASC
    `)
    .all(ownerId)
  const starredCount = db
    .prepare('SELECT COUNT(*) AS count FROM recordings WHERE user_id = ? AND starred = 1')
    .get(ownerId).count
  return [
    { ...STARRED_GROUP, recordingCount: Number(starredCount) },
    ...rows.map((row) => ({
      id: row.id,
      name: row.name,
      color: row.color,
      createdAt: row.createdAt,
      recordingCount: Number(row.recordingCount),
      special: false,
    })),
  ]
}

export function getStats(db, ownerId, today) {
  const total = db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(duration_ms), 0) AS duration FROM recordings WHERE user_id = ?').get(ownerId)
  const transcribed = db.prepare("SELECT COUNT(*) AS count FROM recordings WHERE user_id = ? AND status = 'completed'").get(ownerId)
  const todayCount = db.prepare('SELECT COUNT(*) AS count FROM recordings WHERE user_id = ? AND recorded_date = ?').get(ownerId, today)
  const groups = db.prepare('SELECT COUNT(*) AS count FROM groups WHERE user_id = ?').get(ownerId)
  const recent = db
    .prepare(`
      SELECT recorded_date AS date, COUNT(*) AS count
      FROM recordings
      WHERE user_id = ? AND recorded_date <= ?
      GROUP BY recorded_date
      ORDER BY recorded_date DESC
      LIMIT 60
    `)
    .all(ownerId, today)
  return {
    totalRecordings: Number(total.count),
    totalDurationMs: Number(total.duration),
    transcribedCount: Number(transcribed.count),
    todayCount: Number(todayCount.count),
    groupCount: Number(groups.count),
    recentDays: recent.map((row) => ({ date: row.date, count: Number(row.count) })),
  }
}

export function calendarCounts(db, ownerId, from, to) {
  const rows = db
    .prepare(`
      SELECT recorded_date AS date, COUNT(*) AS count
      FROM recordings
      WHERE user_id = ? AND recorded_date BETWEEN ? AND ?
      GROUP BY recorded_date
      ORDER BY recorded_date ASC
    `)
    .all(ownerId, from, to)
  return rows.map((row) => ({ date: row.date, count: Number(row.count) }))
}

export function recordingFilePath(config, row) {
  return path.join(config.uploadsDir, row.stored_name)
}

export function touchRecording(db, recordingId, patch = {}) {
  const allowed = ['title', 'status', 'error', 'language', 'connector_id', 'transcribed_at', 'duration_ms', 'recorded_at', 'recorded_date', 'starred']
  const fields = []
  const values = []
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.includes(key)) continue
    fields.push(`${key} = ?`)
    values.push(value)
  }
  fields.push('updated_at = ?')
  values.push(nowIso())
  values.push(recordingId)
  db.prepare(`UPDATE recordings SET ${fields.join(', ')} WHERE id = ?`).run(...values)
}
