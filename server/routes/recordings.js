import fs from 'node:fs'
import { createReadStream } from 'node:fs'
import { stat, unlink } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import crypto from 'node:crypto'
import { config } from '../config.js'
import { transaction } from '../db.js'
import {
  HttpError,
  clamp,
  displayTitleFromDate,
  fileExtensionFor,
  isDateString,
  nowIso,
  parseDate,
  parseIdList,
  parseInteger,
  requireDateString,
  requireString,
  sanitizeFileName,
  toSafeInt,
} from '../utils.js'
import {
  calendarCounts,
  getStats,
  listRecordings,
  recordingDetail,
  recordingFilePath,
  setRecordingGroups,
  touchRecording,
} from '../services/recordings.js'

function localDateString(iso) {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseBoolean(value, field) {
  if (value === true || value === 1 || value === '1' || value === 'true') return true
  if (value === false || value === 0 || value === '0' || value === 'false') return false
  throw new HttpError(400, `${field} 必须是布尔值`, 'INVALID_INPUT')
}

function optionalBooleanQuery(value, field) {
  if (value === undefined || value === '') return undefined
  return parseBoolean(value, field)
}

function parseDurationRange(query) {
  const min = query?.minDurationMs !== undefined && query?.minDurationMs !== ''
    ? parseInteger(query.minDurationMs, 'minDurationMs', { min: 0 })
    : undefined
  const max = query?.maxDurationMs !== undefined && query?.maxDurationMs !== ''
    ? parseInteger(query.maxDurationMs, 'maxDurationMs', { min: 0 })
    : undefined
  if (min !== undefined && max !== undefined && min > max) {
    throw new HttpError(400, 'minDurationMs 不能大于 maxDurationMs', 'INVALID_RANGE')
  }
  return { minDurationMs: min, maxDurationMs: max }
}

function allowedAudio(mimeType, fileName) {
  const mime = (mimeType || '').toLowerCase()
  if (mime.startsWith('audio/')) return true
  if (mime === 'video/webm' || mime === 'video/mp4' || mime === 'application/ogg') return true
  return /\.(webm|ogg|oga|opus|mp3|m4a|mp4|wav|flac|aac|amr|caf|wma)$/i.test(fileName || '')
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim())
  if (!match) return null
  let start
  let end
  if (match[1] === '' && match[2] === '') return null
  if (match[1] === '') {
    const suffix = Number(match[2])
    if (!Number.isFinite(suffix) || suffix <= 0) return null
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] === '' ? size - 1 : Number(match[2])
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) return null
  return { start, end: Math.min(end, size - 1) }
}

export default async function recordingRoutes(app, { db, access, events, transcription }) {
  app.get('/api/recordings', { preHandler: access.read }, async request => {
    const date = request.query?.date ? requireDateString(request.query.date, 'date') : undefined
    const groupId = typeof request.query?.groupId === 'string' ? request.query.groupId : undefined
    const status = typeof request.query?.status === 'string' ? request.query.status : undefined
    if (status && !['untranscribed', 'queued', 'processing', 'completed', 'failed'].includes(status)) {
      throw new HttpError(400, '无效的状态筛选', 'INVALID_STATUS')
    }
    const limit = clamp(parseInteger(request.query?.limit, 'limit', { min: 1, max: 200, fallback: 100 }), 1, 200)
    const offset = parseInteger(request.query?.offset, 'offset', { min: 0, max: 1_000_000, fallback: 0 })
    const starred = optionalBooleanQuery(request.query?.starred, 'starred')
    const { minDurationMs, maxDurationMs } = parseDurationRange(request.query)
    return listRecordings(db, request.ownerId, {
      date,
      groupId,
      status,
      starred,
      minDurationMs,
      maxDurationMs,
      limit,
      offset,
    })
  })

  app.get('/api/recordings/:id', { preHandler: access.read }, async request => {
    const recording = recordingDetail(db, request.params.id, request.ownerId)
    if (!recording) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')
    return recording
  })

  app.post('/api/recordings', { preHandler: access.write }, async (request, reply) => {
    if (!request.isMultipart()) throw new HttpError(400, '请使用 multipart/form-data 上传音频', 'INVALID_UPLOAD')
    let storedPath = null
    let storedName = null
    let originalName = ''
    let mimeType = 'application/octet-stream'
    let fileSize = 0
    const fields = {}

    try {
      for await (const part of request.parts()) {
        if (part.type === 'file') {
          if (storedPath) {
            part.file.resume()
            continue
          }
          originalName = sanitizeFileName(part.filename || 'recording')
          mimeType = part.mimetype || 'application/octet-stream'
          if (!allowedAudio(mimeType, originalName)) {
            part.file.resume()
            throw new HttpError(400, '请上传音频文件', 'UNSUPPORTED_AUDIO')
          }
          const extension = fileExtensionFor(mimeType, originalName)
          storedName = `${crypto.randomUUID()}${extension}`
          storedPath = path.join(config.uploadsDir, storedName)
          await pipeline(part.file, fs.createWriteStream(storedPath, { flags: 'wx' }))
          if (part.file.truncated) {
            throw new HttpError(413, '音频文件过大', 'FILE_TOO_LARGE')
          }
          const info = await stat(storedPath)
          fileSize = info.size
        } else {
          fields[part.fieldname] = part.value
        }
      }

      if (!storedPath || !fileSize) throw new HttpError(400, '没有收到音频文件', 'NO_FILE')

      const recordedAt = parseDate(fields.recordedAt, '录音时间', nowIso())
      const recordedDate = fields.recordedDate
        ? requireDateString(fields.recordedDate, '录音日期')
        : localDateString(recordedAt)
      const durationMs = clamp(toSafeInt(fields.durationMs, 0), 0, 24 * 60 * 60 * 1000)
      const title = fields.title
        ? requireString(fields.title, '标题', { min: 1, max: 200 })
        : originalName.replace(/\.[^.]+$/, '') || displayTitleFromDate(recordedAt)
      const groupIds = fields.groupIds ? parseIdList(fields.groupIds, '分组') : []
      const language = typeof fields.language === 'string' ? fields.language.trim().slice(0, 40) : ''
      const starred = fields.starred !== undefined && fields.starred !== ''
        ? parseBoolean(fields.starred, 'starred')
        : false

      const id = crypto.randomUUID()
      const createdAt = nowIso()
      transaction(() => {
        db.prepare(`
          INSERT INTO recordings (
            id, user_id, title, stored_name, original_name, mime_type, size_bytes, duration_ms,
            recorded_at, recorded_date, created_at, updated_at, status, language, starred
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'untranscribed', ?, ?)
        `).run(
          id,
          request.ownerId,
          title,
          storedName,
          originalName,
          mimeType,
          fileSize,
          durationMs,
          recordedAt,
          recordedDate,
          createdAt,
          createdAt,
          language,
          starred ? 1 : 0,
        )
        setRecordingGroups(db, id, request.ownerId, groupIds)
      })

      reply.code(201)
      return recordingDetail(db, id, request.ownerId)
    } catch (error) {
      if (storedPath) await unlink(storedPath).catch(() => {})
      throw error
    }
  })

  app.patch('/api/recordings/:id', { preHandler: access.write }, async request => {
    const row = db
      .prepare('SELECT * FROM recordings WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!row) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')

    const patch = {}
    if (request.body?.title !== undefined) {
      patch.title = requireString(request.body.title, '标题', { min: 1, max: 200 })
    }
    let recordedAt = row.recorded_at
    if (request.body?.recordedAt !== undefined) {
      recordedAt = parseDate(request.body.recordedAt, '录音时间')
      patch.recorded_at = recordedAt
    }
    if (request.body?.recordedDate !== undefined) {
      patch.recorded_date = requireDateString(request.body.recordedDate, '录音日期')
    } else if (patch.recorded_at) {
      patch.recorded_date = localDateString(recordedAt)
    }
    if (request.body?.starred !== undefined) {
      if (typeof request.body.starred !== 'boolean') {
        throw new HttpError(400, 'starred 必须是布尔值', 'INVALID_INPUT')
      }
      patch.starred = request.body.starred ? 1 : 0
    }

    const groupIds = request.body?.groupIds
    if (groupIds !== undefined && !Array.isArray(groupIds)) {
      throw new HttpError(400, 'groupIds 必须是数组', 'INVALID_INPUT')
    }

    transaction(() => {
      if (Object.keys(patch).length) touchRecording(db, row.id, patch)
      if (groupIds !== undefined) setRecordingGroups(db, row.id, request.ownerId, groupIds)
    })
    return recordingDetail(db, row.id, request.ownerId)
  })

  app.delete('/api/recordings/:id', { preHandler: access.write }, async (request, reply) => {
    const row = db
      .prepare('SELECT * FROM recordings WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!row) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')
    db.prepare('DELETE FROM recordings WHERE id = ?').run(row.id)
    await unlink(recordingFilePath(config, row)).catch(() => {})
    reply.code(204)
    return reply.send()
  })

  app.post('/api/recordings/:id/transcribe', { preHandler: access.write }, async (request, reply) => {
    const recording = db
      .prepare('SELECT * FROM recordings WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!recording) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')

    const connectorId = typeof request.body?.connectorId === 'string' ? request.body.connectorId : ''
    if (!connectorId) throw new HttpError(400, '请选择连接器', 'CONNECTOR_REQUIRED')
    const connector = db
      .prepare('SELECT * FROM connectors WHERE id = ? AND user_id = ?')
      .get(connectorId, request.ownerId)
    if (!connector) throw new HttpError(404, '找不到该连接器', 'CONNECTOR_NOT_FOUND')
    if (!connector.enabled) throw new HttpError(400, '该连接器已停用', 'CONNECTOR_DISABLED')

    const info = await stat(recordingFilePath(config, recording)).catch(() => null)
    if (!info) throw new HttpError(410, '音频文件已丢失', 'AUDIO_MISSING')

    const active = transcription.activeJob(recording.id)
    if (active) {
      throw new HttpError(409, '该录音已有转写任务正在进行', 'JOB_ACTIVE', { jobId: active.id, status: active.status })
    }

    const { jobId } = transcription.enqueue(recording.id, connector.id, request.ownerId)
    reply.code(202)
    return { jobId, status: 'queued' }
  })

  app.get('/api/recordings/:id/events', { preHandler: access.read }, async (request, reply) => {
    const recording = recordingDetail(db, request.params.id, request.ownerId)
    if (!recording) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')

    reply.hijack()
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    reply.raw.write('retry: 3000\n\n')
    reply.raw.write(`event: snapshot\ndata: ${JSON.stringify({ type: 'snapshot', recording })}\n\n`)
    request.raw.socket?.setTimeout(0)

    const unsubscribe = events.subscribe(recording.id, reply.raw)
    const heartbeat = setInterval(() => {
      try {
        reply.raw.write(': ping\n\n')
      } catch {
        // Cleanup is handled by the close event.
      }
    }, 25_000)

    request.raw.on('close', () => {
      clearInterval(heartbeat)
      unsubscribe()
    })
    return reply
  })

  app.get('/api/recordings/:id/audio', { preHandler: access.read }, async (request, reply) => {
    const row = db
      .prepare('SELECT * FROM recordings WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!row) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')
    const filePath = recordingFilePath(config, row)
    const info = await stat(filePath).catch(() => null)
    if (!info) throw new HttpError(410, '音频文件已丢失', 'AUDIO_MISSING')

    reply.header('Content-Type', row.mime_type || 'application/octet-stream')
    reply.header('Accept-Ranges', 'bytes')
    reply.header('Cache-Control', 'private, max-age=0, must-revalidate')
    reply.header('Last-Modified', info.mtime.toUTCString())
    if (row.original_name) {
      // encodeURIComponent leaves `'` untouched, but it is not an RFC 5987 attr-char.
      const encodedName = encodeURIComponent(row.original_name).replace(/'/g, '%27')
      reply.header('Content-Disposition', `inline; filename*=UTF-8''${encodedName}`)
    }

    const range = parseByteRange(request.headers.range, info.size)
    if (request.headers.range && !range) {
      reply.code(416).header('Content-Range', `bytes */${info.size}`)
      return reply.send()
    }
    if (range) {
      reply.code(206)
      reply.header('Content-Range', `bytes ${range.start}-${range.end}/${info.size}`)
      reply.header('Content-Length', range.end - range.start + 1)
      return reply.send(createReadStream(filePath, { start: range.start, end: range.end }))
    }
    reply.header('Content-Length', info.size)
    return reply.send(createReadStream(filePath))
  })

  app.get('/api/calendar', { preHandler: access.read }, async request => {
    const from = requireDateString(request.query?.from, 'from')
    const to = requireDateString(request.query?.to, 'to')
    const days = Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86_400_000)
    if (days < 0 || days > 366) throw new HttpError(400, '日期范围无效', 'INVALID_RANGE')
    return { days: calendarCounts(db, request.ownerId, from, to) }
  })

  app.get('/api/stats', { preHandler: access.read }, async request => {
    let today = request.query?.today
    if (today !== undefined) today = requireDateString(today, 'today')
    else today = localDateString(nowIso())
    return getStats(db, request.ownerId, today)
  })
}
