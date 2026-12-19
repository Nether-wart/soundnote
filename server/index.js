import { existsSync } from 'node:fs'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import { config } from './config.js'
import { db } from './db.js'
import { createAccess } from './access.js'
import { getPrivacyMode, readSession } from './auth.js'
import { createEventHub } from './services/events.js'
import { createTranscriptionService } from './services/transcription.js'
import { HttpError } from './utils.js'
import authRoutes from './routes/auth.js'
import recordingRoutes from './routes/recordings.js'
import groupRoutes from './routes/groups.js'
import connectorRoutes from './routes/connectors.js'
import searchRoutes from './routes/search.js'
import settingsRoutes from './routes/settings.js'
import tagRoutes from './routes/tags.js'

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
  bodyLimit: 2 * 1024 * 1024,
  trustProxy: config.trustProxy,
})

await app.register(cookie)
await app.register(multipart, {
  limits: {
    fileSize: config.maxUploadBytes,
    files: 1,
    fields: 24,
    parts: 30,
  },
})

const access = createAccess(db)
const events = createEventHub()
const transcription = createTranscriptionService({ db, events, config })

app.decorate('access', access)
app.decorate('events', events)
app.decorate('transcription', transcription)
app.decorate('db', db)

app.addHook('onRequest', async request => {
  request.authUser = readSession(db, request)
  request.privacyMode = getPrivacyMode(db)
})

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "script-src 'self'",
  // Griffel (Fluent UI) injects <style> elements at runtime, so inline styles
  // must stay allowed; scripts do not need it.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
].join('; ')

app.addHook('onSend', async (request, reply, payload) => {
  reply.header('X-Content-Type-Options', 'nosniff')
  reply.header('Referrer-Policy', 'same-origin')
  reply.header('X-Frame-Options', 'SAMEORIGIN')
  reply.header('Content-Security-Policy', CONTENT_SECURITY_POLICY)
  reply.header('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()')
  if (request.url.startsWith('/api/') && !reply.getHeader('Cache-Control')) {
    reply.header('Cache-Control', 'no-store')
  }
  return payload
})

app.setErrorHandler((error, request, reply) => {
  if (error instanceof HttpError) {
    return reply.code(error.status).send({
      error: {
        message: error.message,
        code: error.code,
        ...(error.details ? { details: error.details } : {}),
      },
    })
  }
  if (error.code === 'FST_REQ_FILE_TOO_LARGE' || error.code === 'FST_FILES_LIMIT') {
    return reply.code(413).send({
      error: { message: '音频文件超过大小限制', code: 'FILE_TOO_LARGE' },
    })
  }
  if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
    return reply.code(error.statusCode).send({
      error: { message: error.message || '请求无效', code: error.code || 'BAD_REQUEST' },
    })
  }
  request.log.error(error)
  return reply.code(500).send({
    error: { message: '服务器发生错误', code: 'INTERNAL_ERROR' },
  })
})

app.get('/api/health', async () => ({
  ok: true,
  app: '声笺 Soundnote',
  version: '1.0.0',
}))

await app.register(authRoutes, { db, access })
await app.register(recordingRoutes, { db, access, events, transcription, config })
await app.register(tagRoutes, { db, access })
await app.register(groupRoutes, { db, access })
await app.register(connectorRoutes, { db, access })
await app.register(searchRoutes, { db, access })
await app.register(settingsRoutes, { db, access })

if (existsSync(config.distDir)) {
  await app.register(fastifyStatic, {
    root: config.distDir,
    prefix: '/',
    index: ['index.html'],
  })
}

app.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api/')) {
    return reply.code(404).send({
      error: { message: '接口不存在', code: 'NOT_FOUND' },
    })
  }
  if (existsSync(config.distDir)) {
    return reply.sendFile('index.html')
  }
  return reply.code(404).send({
    error: {
      message: '前端尚未构建。开发时请访问 Vite 地址，或运行 npm run build 后重启服务。',
      code: 'FRONTEND_NOT_BUILT',
    },
  })
})

try {
  await app.listen({ host: config.host, port: config.port })
  app.log.info(`声笺 API 已启动：http://${config.host}:${config.port}`)
  if (!existsSync(config.distDir)) {
    app.log.info('开发模式：请同时运行 Vite（npm run dev），或先执行 npm run build。')
  }
} catch (error) {
  app.log.error(error)
  process.exit(1)
}

async function shutdown(signal) {
  app.log.info(`收到 ${signal}，正在关闭…`)
  try {
    await app.close()
  } finally {
    db.close()
    process.exit(0)
  }
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
