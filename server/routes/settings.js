import { config } from '../config.js'
import { HttpError, nowIso } from '../utils.js'
import { getPrivacyMode } from '../auth.js'

const MODES = new Set(['private', 'public_read', 'public'])

export default async function settingsRoutes(app, { db, access }) {
  app.get('/api/settings', { preHandler: access.read }, async request => {
    return {
      privacyMode: getPrivacyMode(db, request.ownerId),
      maxUploadMb: Math.round(config.maxUploadBytes / 1024 / 1024),
      app: '声笺 Soundnote',
      version: '1.0.0',
      node: process.version,
    }
  })

  app.patch('/api/settings/privacy', { preHandler: access.authOnly }, async request => {
    const mode = request.body?.privacyMode
    if (!MODES.has(mode)) throw new HttpError(400, '无效的隐私模式', 'INVALID_PRIVACY_MODE')
    const updatedAt = nowIso()
    db.prepare(`
      INSERT INTO settings (user_id, privacy_mode, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET privacy_mode = excluded.privacy_mode, updated_at = excluded.updated_at
    `).run(request.ownerId, mode, updatedAt)
    return { privacyMode: mode, updatedAt }
  })
}
