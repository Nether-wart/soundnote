import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(serverDir, '..')

// Node >= 20.12: load .env without extra dependencies.
try {
  process.loadEnvFile(path.join(root, '.env'))
} catch {
  // .env is optional.
}

const dataDir = path.resolve(root, process.env.DATA_DIR || 'data')
const uploadsDir = path.join(dataDir, 'uploads')

fs.mkdirSync(uploadsDir, { recursive: true })

export const config = {
  root,
  serverDir,
  dataDir,
  uploadsDir,
  dbPath: path.join(dataDir, 'soundnote.db'),
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 3001),
  cookieName: 'soundnote_session',
  cookieSecure: process.env.COOKIE_SECURE === '1',
  // Only trust X-Forwarded-For when the app really sits behind a reverse proxy.
  // Trusting it unconditionally lets clients spoof request.ip and dodge login throttling.
  trustProxy: process.env.TRUST_PROXY === '1',
  sessionDays: Math.max(1, Number(process.env.SESSION_DAYS || 30)),
  distDir: path.join(root, 'dist'),
  isProduction: process.env.NODE_ENV === 'production',
  maxUploadBytes: 512 * 1024 * 1024,
}
