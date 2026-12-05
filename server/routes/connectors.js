import crypto from 'node:crypto'
import { HttpError, clamp, nowIso, parseInteger, requireHttpUrl, requireString } from '../utils.js'
import { serializeConnector } from '../services/recordings.js'
import { discoverConnector } from '../services/connector-client.js'

const AUTH_TYPES = new Set(['none', 'bearer', 'header'])

function parseAuthType(value, fallback = 'none') {
  if (value === undefined || value === null || value === '') return fallback
  if (!AUTH_TYPES.has(value)) throw new HttpError(400, '无效的认证方式', 'INVALID_AUTH')
  return value
}

function parseStreaming(value, fallback = false) {
  if (value === undefined) return fallback
  return value === true || value === 1 || value === '1' || value === 'true'
}

function parseEnabled(value, fallback = true) {
  if (value === undefined) return fallback
  return value === true || value === 1 || value === '1' || value === 'true'
}

function parseToken(value, fallback = null) {
  if (value === undefined) return fallback
  if (value === null) return null
  if (typeof value !== 'string') throw new HttpError(400, '认证令牌必须是字符串', 'INVALID_AUTH')
  return value.trim() || fallback
}

function normalizeConfig(body, existing = null) {
  const name = body.name !== undefined
    ? requireString(body.name, '连接器名称', { min: 1, max: 80 })
    : existing?.name
  const url = body.url !== undefined ? requireHttpUrl(body.url, '连接器 URL') : existing?.url
  if (!name) throw new HttpError(400, '连接器名称不能为空', 'INVALID_INPUT')
  if (!url) throw new HttpError(400, '连接器 URL 不能为空', 'INVALID_URL')

  const authType = parseAuthType(body.authType, existing?.auth_type || 'none')
  const authHeader = body.authHeader !== undefined
    ? String(body.authHeader || '').trim().slice(0, 100)
    : existing?.auth_header || ''
  if (authType === 'header' && !authHeader) {
    throw new HttpError(400, '自定义认证头名称不能为空', 'INVALID_AUTH')
  }

  let authToken
  if (body.clearAuthToken === true) authToken = null
  else authToken = parseToken(body.authToken, existing?.auth_token ?? null)
  if (authType === 'none') authToken = null

  const streaming = parseStreaming(body.streaming, Boolean(existing?.streaming))
  const maxConcurrency = clamp(
    parseInteger(body.maxConcurrency, '最大并发', { min: 1, max: 64, fallback: Number(existing?.max_concurrency) || 1 }),
    1,
    64,
  )
  const recommendedConcurrency = clamp(
    parseInteger(body.recommendedConcurrency, '推荐并发', {
      min: 1,
      max: 64,
      fallback: Number(existing?.recommended_concurrency) || 1,
    }),
    1,
    maxConcurrency,
  )
  const language = body.language !== undefined
    ? String(body.language || '').trim().slice(0, 40)
    : existing?.language || ''
  const enabled = parseEnabled(body.enabled, existing ? Boolean(existing.enabled) : true)

  return {
    name,
    url,
    authType,
    authHeader: authType === 'header' ? authHeader : '',
    authToken,
    streaming,
    maxConcurrency,
    recommendedConcurrency,
    language,
    enabled,
  }
}

export default async function connectorRoutes(app, { db, access }) {
  app.get('/api/connectors', { preHandler: access.read }, async request => {
    const rows = db
      .prepare(`
        SELECT c.*,
          (SELECT COUNT(*) FROM recordings r WHERE r.connector_id = c.id) AS recording_count,
          (SELECT COUNT(*) FROM jobs j WHERE j.connector_id = c.id AND j.status IN ('queued', 'running')) AS active_jobs
        FROM connectors c
        WHERE c.user_id = ?
        ORDER BY c.created_at ASC
      `)
      .all(request.ownerId)
    return {
      connectors: rows.map(row => ({
        ...serializeConnector(row),
        recordingCount: Number(row.recording_count),
        activeJobs: Number(row.active_jobs),
      })),
    }
  })

  app.post('/api/connectors', { preHandler: access.write }, async (request, reply) => {
    const config = normalizeConfig(request.body || {})
    const id = crypto.randomUUID()
    const createdAt = nowIso()
    db.prepare(`
      INSERT INTO connectors (
        id, user_id, name, url, method, auth_type, auth_header, auth_token, streaming,
        max_concurrency, recommended_concurrency, language, enabled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'POST', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      request.ownerId,
      config.name,
      config.url,
      config.authType,
      config.authHeader || null,
      config.authToken,
      config.streaming ? 1 : 0,
      config.maxConcurrency,
      config.recommendedConcurrency,
      config.language,
      config.enabled ? 1 : 0,
      createdAt,
      createdAt,
    )
    const row = db.prepare('SELECT * FROM connectors WHERE id = ?').get(id)
    reply.code(201)
    return serializeConnector(row)
  })

  app.patch('/api/connectors/:id', { preHandler: access.write }, async request => {
    const existing = db
      .prepare('SELECT * FROM connectors WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!existing) throw new HttpError(404, '找不到该连接器', 'NOT_FOUND')
    const config = normalizeConfig(request.body || {}, existing)
    db.prepare(`
      UPDATE connectors SET
        name = ?, url = ?, auth_type = ?, auth_header = ?, auth_token = ?, streaming = ?,
        max_concurrency = ?, recommended_concurrency = ?, language = ?, enabled = ?, updated_at = ?
      WHERE id = ?
    `).run(
      config.name,
      config.url,
      config.authType,
      config.authHeader || null,
      config.authToken,
      config.streaming ? 1 : 0,
      config.maxConcurrency,
      config.recommendedConcurrency,
      config.language,
      config.enabled ? 1 : 0,
      nowIso(),
      existing.id,
    )
    return serializeConnector(db.prepare('SELECT * FROM connectors WHERE id = ?').get(existing.id))
  })

  app.delete('/api/connectors/:id', { preHandler: access.write }, async (request, reply) => {
    const existing = db
      .prepare('SELECT * FROM connectors WHERE id = ? AND user_id = ?')
      .get(request.params.id, request.ownerId)
    if (!existing) throw new HttpError(404, '找不到该连接器', 'NOT_FOUND')
    const active = db
      .prepare("SELECT COUNT(*) AS count FROM jobs WHERE connector_id = ? AND status IN ('queued', 'running')")
      .get(existing.id).count
    if (Number(active) > 0) {
      throw new HttpError(409, '该连接器仍有排队或进行中的转写任务，请稍后再删除', 'CONNECTOR_BUSY')
    }
    db.prepare('DELETE FROM connectors WHERE id = ?').run(existing.id)
    reply.code(204)
    return reply.send()
  })

  app.post('/api/connectors/discover', { preHandler: access.write }, async request => {
    const body = request.body || {}
    let existing = null
    if (body.connectorId) {
      existing = db
        .prepare('SELECT * FROM connectors WHERE id = ? AND user_id = ?')
        .get(body.connectorId, request.ownerId)
      if (!existing) throw new HttpError(404, '找不到该连接器', 'NOT_FOUND')
    }
    const url = requireHttpUrl(body.url || existing?.url, '连接器 URL')
    const authType = parseAuthType(body.authType, existing?.auth_type || 'none')
    const authHeader = body.authHeader !== undefined
      ? String(body.authHeader || '').trim().slice(0, 100)
      : existing?.auth_header || ''
    if (authType === 'header' && !authHeader) {
      throw new HttpError(400, '自定义认证头名称不能为空', 'INVALID_AUTH')
    }
    const authToken = parseToken(body.authToken, existing?.auth_token ?? null)
    const connector = {
      url,
      auth_type: authType,
      auth_header: authHeader,
      auth_token: authType === 'none' ? null : authToken,
    }
    try {
      return await discoverConnector(connector)
    } catch (error) {
      throw new HttpError(502, error.message || '无法读取连接器能力', 'CONNECTOR_UNREACHABLE')
    }
  })
}
