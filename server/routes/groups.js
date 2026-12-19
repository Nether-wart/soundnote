import crypto from 'node:crypto'
import { HttpError, nowIso, requireString } from '../utils.js'
import { listGroups, STARRED_GROUP_ID } from '../services/recordings.js'

const COLOR_RE = /^#[0-9a-fA-F]{6}$/
const DEFAULT_COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#6d597a', '#457b9d', '#f4a261', '#84a98c', '#bc6c25']

function parseColor(value, fallback = DEFAULT_COLORS[0]) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value !== 'string' || !COLOR_RE.test(value)) {
    throw new HttpError(400, '颜色格式应为 #RRGGBB', 'INVALID_COLOR')
  }
  return value
}

export default async function groupRoutes(app, { db, access }) {
  app.get('/api/groups', { preHandler: access.read }, async request => {
    return { groups: listGroups(db, request.ownerId) }
  })

  app.post('/api/groups', { preHandler: access.write }, async (request, reply) => {
    const name = requireString(request.body?.name, '分组名称', { min: 1, max: 40 })
    const count = db.prepare('SELECT COUNT(*) AS count FROM groups WHERE user_id = ?').get(request.ownerId).count
    const color = parseColor(request.body?.color, DEFAULT_COLORS[Number(count) % DEFAULT_COLORS.length])
    const id = crypto.randomUUID()
    const createdAt = nowIso()
    db.prepare('INSERT INTO groups (id, user_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)').run(
      id,
      request.ownerId,
      name,
      color,
      createdAt,
    )
    reply.code(201)
    return { id, name, color, createdAt, recordingCount: 0, special: false }
  })

  app.patch('/api/groups/:id', { preHandler: access.write }, async request => {
    if (request.params.id === STARRED_GROUP_ID) {
      throw new HttpError(400, '星标分组是系统分组，不能修改或删除', 'GROUP_PROTECTED')
    }
    const group = db
      .prepare('SELECT * FROM groups WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!group) throw new HttpError(404, '找不到该分组', 'NOT_FOUND')
    const name = request.body?.name !== undefined
      ? requireString(request.body.name, '分组名称', { min: 1, max: 40 })
      : group.name
    const color = request.body?.color !== undefined ? parseColor(request.body.color) : group.color
    db.prepare('UPDATE groups SET name = ?, color = ? WHERE id = ?').run(name, color, group.id)
    const groups = listGroups(db, request.ownerId)
    return groups.find((item) => item.id === group.id)
  })

  app.delete('/api/groups/:id', { preHandler: access.write }, async (request, reply) => {
    if (request.params.id === STARRED_GROUP_ID) {
      throw new HttpError(400, '星标分组是系统分组，不能修改或删除', 'GROUP_PROTECTED')
    }
    const group = db
      .prepare('SELECT id FROM groups WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!group) throw new HttpError(404, '找不到该分组', 'NOT_FOUND')
    db.prepare('DELETE FROM groups WHERE id = ?').run(group.id)
    reply.code(204)
    return reply.send()
  })
}
