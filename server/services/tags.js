import crypto from 'node:crypto'
import { HttpError, nowIso, parseInteger } from '../utils.js'

export const TAG_TARGET_TYPES = ['recording', 'range', 'segment']
const TAG_TITLE_MAX = 80
const TAG_COMMENT_MAX = 1000
const TARGET_ALIASES = {
  recording: 'recording',
  whole: 'recording',
  range: 'range',
  time_range: 'range',
  'time-range': 'range',
  segment: 'segment',
  sentence: 'segment',
}

export function serializeTag(row) {
  return {
    id: row.id,
    recordingId: row.recording_id,
    targetType: row.target_type,
    startMs: row.start_ms === null || row.start_ms === undefined ? null : Number(row.start_ms),
    endMs: row.end_ms === null || row.end_ms === undefined ? null : Number(row.end_ms),
    segmentId: row.segment_id === null || row.segment_id === undefined ? null : Number(row.segment_id),
    title: row.title || null,
    comment: row.comment || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function tagsForRecording(db, recordingId) {
  return db
    .prepare('SELECT * FROM tags WHERE recording_id = ? ORDER BY created_at ASC, rowid ASC')
    .all(recordingId)
    .map(serializeTag)
}

export function tagsForRecordings(db, recordingIds) {
  const map = new Map()
  if (!recordingIds.length) return map
  const placeholders = recordingIds.map(() => '?').join(',')
  const rows = db
    .prepare(`SELECT * FROM tags WHERE recording_id IN (${placeholders}) ORDER BY created_at ASC, rowid ASC`)
    .all(...recordingIds)
  for (const row of rows) {
    if (!map.has(row.recording_id)) map.set(row.recording_id, [])
    map.get(row.recording_id).push(serializeTag(row))
  }
  return map
}

function hasValue(value) {
  return value !== undefined && value !== null && value !== ''
}

function parseTagText(value, field, maxLength) {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} 必须是字符串`, 'INVALID_TAG')
  }
  const text = value.trim()
  if (!text) return null
  if (text.length > maxLength) {
    throw new HttpError(400, `${field} 不能超过 ${maxLength} 个字符`, 'INVALID_TAG')
  }
  return text
}

function resolveTargetType(input) {
  const raw = input.targetType ?? input.scope ?? input.target
  if (!hasValue(raw)) {
    if (hasValue(input.segmentId)) return 'segment'
    if (hasValue(input.startMs) || hasValue(input.endMs)) return 'range'
    return 'recording'
  }
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'targetType 必须是 recording、range 或 segment', 'INVALID_TAG_TARGET')
  }
  const resolved = TARGET_ALIASES[raw.trim().toLowerCase()]
  if (!resolved) {
    throw new HttpError(400, 'targetType 必须是 recording、range 或 segment', 'INVALID_TAG_TARGET')
  }
  return resolved
}

function resolveTarget(db, recording, input) {
  const targetType = resolveTargetType(input)
  if (targetType === 'recording') {
    return { targetType, startMs: null, endMs: null, segmentId: null }
  }
  if (targetType === 'range') {
    const startMs = parseInteger(input.startMs ?? input.start_ms, 'startMs', { min: 0, max: Number.MAX_SAFE_INTEGER })
    const endMs = parseInteger(input.endMs ?? input.end_ms, 'endMs', { min: 0, max: Number.MAX_SAFE_INTEGER })
    if (endMs <= startMs) {
      throw new HttpError(400, 'endMs 必须大于 startMs', 'INVALID_TAG_RANGE')
    }
    const durationMs = Number(recording.duration_ms) || 0
    if (durationMs > 0 && endMs > durationMs) {
      throw new HttpError(400, '时间段超出录音长度', 'INVALID_TAG_RANGE', { durationMs })
    }
    return { targetType, startMs, endMs, segmentId: null }
  }

  const segmentId = parseInteger(input.segmentId ?? input.segment_id, 'segmentId', { min: 1, max: Number.MAX_SAFE_INTEGER })
  const segment = db
    .prepare('SELECT id, start_ms, end_ms FROM transcript_segments WHERE id = ? AND recording_id = ?')
    .get(segmentId, recording.id)
  if (!segment) {
    throw new HttpError(404, '找不到该转写片段', 'SEGMENT_NOT_FOUND')
  }
  return {
    targetType,
    startMs: Number(segment.start_ms),
    endMs: Number(segment.end_ms),
    segmentId: Number(segment.id),
  }
}

export function createTag(db, ownerId, recordingId, input = {}) {
  const recording = db
    .prepare('SELECT id, duration_ms FROM recordings WHERE id = ? AND user_id = ?')
    .get(recordingId, ownerId)
  if (!recording) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')

  const title = parseTagText(input.title, 'title', TAG_TITLE_MAX) ?? null
  const comment = parseTagText(input.comment, 'comment', TAG_COMMENT_MAX) ?? null
  if (title === null && comment === null) {
    throw new HttpError(400, '标签至少需要 title 或 comment', 'INVALID_TAG')
  }
  const target = resolveTarget(db, recording, input)

  const id = crypto.randomUUID()
  const now = nowIso()
  db.prepare(`
    INSERT INTO tags (
      id, user_id, recording_id, target_type, start_ms, end_ms, segment_id,
      title, comment, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    ownerId,
    recording.id,
    target.targetType,
    target.startMs,
    target.endMs,
    target.segmentId,
    title,
    comment,
    now,
    now,
  )
  return serializeTag(db.prepare('SELECT * FROM tags WHERE id = ?').get(id))
}

export function updateTag(db, ownerId, tagId, input = {}) {
  const row = db.prepare('SELECT * FROM tags WHERE id = ? AND user_id = ?').get(tagId, ownerId)
  if (!row) throw new HttpError(404, '找不到该标签', 'NOT_FOUND')
  if (!Object.hasOwn(input, 'title') && !Object.hasOwn(input, 'comment')) {
    throw new HttpError(400, '请提供要修改的 title 或 comment', 'INVALID_TAG')
  }

  const nextTitle = Object.hasOwn(input, 'title')
    ? (parseTagText(input.title, 'title', TAG_TITLE_MAX) ?? null)
    : row.title
  const nextComment = Object.hasOwn(input, 'comment')
    ? (parseTagText(input.comment, 'comment', TAG_COMMENT_MAX) ?? null)
    : row.comment
  if (nextTitle === null && nextComment === null) {
    throw new HttpError(400, '标签至少需要 title 或 comment', 'INVALID_TAG')
  }

  db.prepare('UPDATE tags SET title = ?, comment = ?, updated_at = ? WHERE id = ?').run(
    nextTitle,
    nextComment,
    nowIso(),
    row.id,
  )
  return serializeTag(db.prepare('SELECT * FROM tags WHERE id = ?').get(row.id))
}

export function deleteTag(db, ownerId, tagId) {
  const row = db.prepare('SELECT id FROM tags WHERE id = ? AND user_id = ?').get(tagId, ownerId)
  if (!row) throw new HttpError(404, '找不到该标签', 'NOT_FOUND')
  db.prepare('DELETE FROM tags WHERE id = ?').run(row.id)
}

export function listTags(db, ownerId, filters = {}) {
  const where = ['user_id = ?']
  const params = [ownerId]
  if (filters.recordingId) {
    where.push('recording_id = ?')
    params.push(filters.recordingId)
  }
  if (filters.targetType) {
    if (!TAG_TARGET_TYPES.includes(filters.targetType)) {
      throw new HttpError(400, 'targetType 必须是 recording、range 或 segment', 'INVALID_TAG_TARGET')
    }
    where.push('target_type = ?')
    params.push(filters.targetType)
  }
  if (filters.segmentId !== undefined) {
    where.push('segment_id = ?')
    params.push(filters.segmentId)
  }
  if (filters.title !== undefined) {
    where.push('title = ?')
    params.push(filters.title)
  }
  return db
    .prepare(`SELECT * FROM tags WHERE ${where.join(' AND ')} ORDER BY created_at DESC, rowid DESC`)
    .all(...params)
    .map(serializeTag)
}
