import { HttpError, parseInteger } from '../utils.js'
import {
  TAG_TARGET_TYPES,
  createTag,
  deleteTag,
  listTags,
  tagsForRecording,
  updateTag,
} from '../services/tags.js'

function requireRecording(db, recordingId, ownerId) {
  const row = db
    .prepare('SELECT id FROM recordings WHERE id = ? AND user_id = ?')
    .get(recordingId, ownerId)
  if (!row) throw new HttpError(404, '找不到该录音', 'NOT_FOUND')
  return row
}

export default async function tagRoutes(app, { db, access }) {
  app.get('/api/tags', { preHandler: access.read }, async request => {
    const query = request.query || {}
    const recordingId = typeof query.recordingId === 'string' ? query.recordingId.trim() : ''
    const targetType = typeof query.targetType === 'string' ? query.targetType.trim() : ''
    if (targetType && !TAG_TARGET_TYPES.includes(targetType)) {
      throw new HttpError(400, 'targetType 必须是 recording、range 或 segment', 'INVALID_TAG_TARGET')
    }
    const segmentId = query.segmentId !== undefined && query.segmentId !== ''
      ? parseInteger(query.segmentId, 'segmentId', { min: 1, max: Number.MAX_SAFE_INTEGER })
      : undefined
    const title = typeof query.title === 'string' && query.title.trim()
      ? query.title.trim().slice(0, 80)
      : undefined
    return {
      tags: listTags(db, request.ownerId, {
        recordingId: recordingId || undefined,
        targetType: targetType || undefined,
        segmentId,
        title,
      }),
    }
  })

  app.get('/api/recordings/:id/tags', { preHandler: access.read }, async request => {
    requireRecording(db, request.params.id, request.ownerId)
    return { tags: tagsForRecording(db, request.params.id) }
  })

  app.post('/api/recordings/:id/tags', { preHandler: access.write }, async (request, reply) => {
    const tag = createTag(db, request.ownerId, request.params.id, request.body || {})
    reply.code(201)
    return tag
  })

  app.patch('/api/tags/:id', { preHandler: access.write }, async request => {
    return updateTag(db, request.ownerId, request.params.id, request.body || {})
  })

  app.delete('/api/tags/:id', { preHandler: access.write }, async (request, reply) => {
    deleteTag(db, request.ownerId, request.params.id)
    reply.code(204)
    return reply.send()
  })
}
