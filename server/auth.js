import crypto from 'node:crypto'
import { config } from './config.js'
import { HttpError, nowIso, requireString } from './utils.js'

const SCRYPT_KEYLEN = 64

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('base64')
  return { salt, hash }
}

export function verifyPassword(password, salt, expectedHash) {
  try {
    const actual = crypto.scryptSync(password, salt, SCRYPT_KEYLEN)
    const expected = Buffer.from(expectedHash, 'base64')
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
  } catch {
    return false
  }
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function getOwner(db) {
  return db.prepare('SELECT id, username, created_at AS createdAt FROM users ORDER BY created_at LIMIT 1').get() || null
}

export function getPrivacyMode(db, userId = null) {
  if (userId) {
    const row = db.prepare('SELECT privacy_mode AS mode FROM settings WHERE user_id = ?').get(userId)
    return row?.mode || 'private'
  }
  const owner = getOwner(db)
  if (!owner) return 'private'
  const row = db.prepare('SELECT privacy_mode AS mode FROM settings WHERE user_id = ?').get(owner.id)
  return row?.mode || 'private'
}

export function readSession(db, request) {
  const token = request.cookies?.[config.cookieName]
  if (!token || typeof token !== 'string') return null
  const tokenHash = hashToken(token)
  const row = db
    .prepare(`
      SELECT s.expires_at AS expiresAt, u.id, u.username, u.created_at AS createdAt
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash)
  if (!row) return null
  if (new Date(row.expiresAt).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }
  return { id: row.id, username: row.username, createdAt: row.createdAt }
}

export function createSession(db, userId, reply) {
  const token = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashToken(token)
  const createdAt = nowIso()
  const expires = new Date(Date.now() + config.sessionDays * 24 * 60 * 60 * 1000)
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    tokenHash,
    userId,
    createdAt,
    expires.toISOString(),
  )
  reply.setCookie(config.cookieName, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: config.sessionDays * 24 * 60 * 60,
  })
  return token
}

export function destroySession(db, request, reply) {
  const token = request.cookies?.[config.cookieName]
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
  }
  reply.clearCookie(config.cookieName, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
  })
}

export function cleanupSessions(db) {
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(nowIso())
}

export function sessionState(db, user) {
  const owner = getOwner(db)
  const mode = getPrivacyMode(db, owner?.id)
  const needsSetup = !owner
  const authenticated = Boolean(user)
  return {
    needsSetup,
    authenticated,
    user: user ? { id: user.id, username: user.username, createdAt: user.createdAt } : null,
    privacyMode: mode,
    canRead: authenticated || (!needsSetup && mode !== 'private'),
    canWrite: authenticated || (!needsSetup && mode === 'public'),
  }
}

const loginAttempts = new Map()
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS = 12
const ATTEMPT_SWEEP_INTERVAL_MS = 5 * 60 * 1000
const MAX_TRACKED_CLIENTS = 5000
let lastSweepAt = 0

// Drop entries whose window has expired, then cap the map so a flood of distinct
// (possibly spoofed) addresses cannot grow it without bound.
function sweepLoginAttempts(now) {
  if (now - lastSweepAt < ATTEMPT_SWEEP_INTERVAL_MS) return
  lastSweepAt = now
  for (const [ip, entry] of loginAttempts) {
    const times = entry.times.filter((time) => now - time < ATTEMPT_WINDOW_MS)
    if (times.length === 0) loginAttempts.delete(ip)
    else entry.times = times
  }
  while (loginAttempts.size > MAX_TRACKED_CLIENTS) {
    const oldest = loginAttempts.keys().next().value
    if (oldest === undefined) break
    loginAttempts.delete(oldest)
  }
}

export function assertLoginAllowed(ip) {
  const now = Date.now()
  sweepLoginAttempts(now)
  const entry = loginAttempts.get(ip)
  if (!entry) return
  entry.times = entry.times.filter((time) => now - time < ATTEMPT_WINDOW_MS)
  if (entry.times.length >= MAX_ATTEMPTS) {
    throw new HttpError(429, '尝试次数过多，请 15 分钟后再试', 'TOO_MANY_ATTEMPTS')
  }
}

export function recordLoginFailure(ip) {
  const now = Date.now()
  sweepLoginAttempts(now)
  const entry = loginAttempts.get(ip) || { times: [] }
  entry.times = entry.times.filter((time) => now - time < ATTEMPT_WINDOW_MS)
  entry.times.push(now)
  loginAttempts.set(ip, entry)
}

export function clearLoginFailures(ip) {
  loginAttempts.delete(ip)
}

export function validateUsername(value) {
  const username = requireString(value, '用户名', { min: 3, max: 32 })
  if (!/^[\p{L}\p{N}_.-]+$/u.test(username)) {
    throw new HttpError(400, '用户名只能包含文字、数字、下划线、点和短横线', 'INVALID_USERNAME')
  }
  return username
}

export function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8) {
    throw new HttpError(400, '密码至少需要 8 个字符', 'WEAK_PASSWORD')
  }
  if (value.length > 200) {
    throw new HttpError(400, '密码过长', 'INVALID_PASSWORD')
  }
  return value
}
