import crypto from 'node:crypto'
import { config } from '../config.js'
import { transaction } from '../db.js'
import {
  assertLoginAllowed,
  clearLoginFailures,
  cleanupSessions,
  createSession,
  destroySession,
  getOwner,
  hashPassword,
  readSession,
  recordLoginFailure,
  sessionState,
  validatePassword,
  validateUsername,
  verifyPassword,
} from '../auth.js'
import { HttpError, nowIso } from '../utils.js'

export default async function authRoutes(app, { db }) {
  app.get('/api/auth/me', async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    return sessionState(db, request.authUser)
  })

  app.post('/api/auth/setup', async (request, reply) => {
    const owner = getOwner(db)
    if (owner) throw new HttpError(409, '该实例已完成初始化', 'ALREADY_SETUP')
    const username = validateUsername(request.body?.username)
    const password = validatePassword(request.body?.password)
    const { salt, hash } = hashPassword(password)
    const userId = crypto.randomUUID()
    const createdAt = nowIso()

    transaction(() => {
      db.prepare('INSERT INTO users (id, username, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)').run(
        userId,
        username,
        hash,
        salt,
        createdAt,
      )
      db.prepare('INSERT INTO settings (user_id, privacy_mode, updated_at) VALUES (?, ?, ?)').run(
        userId,
        'private',
        createdAt,
      )
    })
    cleanupSessions(db)
    createSession(db, userId, reply)
    const user = { id: userId, username, createdAt }
    reply.code(201)
    return sessionState(db, user)
  })

  app.post('/api/auth/login', async (request, reply) => {
    assertLoginAllowed(request.ip)
    const username = typeof request.body?.username === 'string' ? request.body.username.trim() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (!username || !password) throw new HttpError(400, '请输入用户名和密码', 'INVALID_CREDENTIALS')

    const row = db
      .prepare('SELECT id, username, password_hash AS hash, password_salt AS salt, created_at AS createdAt FROM users WHERE username = ?')
      .get(username)
    if (!row || !verifyPassword(password, row.salt, row.hash)) {
      recordLoginFailure(request.ip)
      throw new HttpError(401, '用户名或密码不正确', 'INVALID_CREDENTIALS')
    }

    clearLoginFailures(request.ip)
    cleanupSessions(db)
    createSession(db, row.id, reply)
    reply.header('Cache-Control', 'no-store')
    return sessionState(db, { id: row.id, username: row.username, createdAt: row.createdAt })
  })

  app.post('/api/auth/logout', async (request, reply) => {
    destroySession(db, request, reply)
    return { ok: true }
  })

  app.patch('/api/auth/password', { preHandler: request => app.access.authOnly(request) }, async (request, reply) => {
    const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : ''
    const newPassword = validatePassword(request.body?.newPassword)
    const row = db
      .prepare('SELECT password_hash AS hash, password_salt AS salt FROM users WHERE id = ?')
      .get(request.authUser.id)
    if (!row || !verifyPassword(currentPassword, row.salt, row.hash)) {
      throw new HttpError(400, '当前密码不正确', 'INVALID_PASSWORD')
    }
    const { salt, hash } = hashPassword(newPassword)
    transaction(() => {
      db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(hash, salt, request.authUser.id)
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(request.authUser.id)
    })
    createSession(db, request.authUser.id, reply)
    return { ok: true }
  })
}
