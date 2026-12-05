import Fastify from 'fastify'
import multipart from '@fastify/multipart'
import { Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const PORT = Number(process.env.CONNECTOR_PORT || 9100)
const HOST = process.env.CONNECTOR_HOST || '127.0.0.1'
const STREAMING = process.env.CONNECTOR_STREAMING !== '0'
const MAX_CONCURRENCY = Number(process.env.CONNECTOR_MAX_CONCURRENCY || 2)
const RECOMMENDED_CONCURRENCY = Number(process.env.CONNECTOR_RECOMMENDED_CONCURRENCY || 1)

const SAMPLE_SENTENCES = [
  '这是一段由模拟连接器生成的演示转写，用来验证时间戳跳转与流式显示。',
  '真正的语音识别由你配置的 HTTP 连接器完成，后端本身不参与识别。',
  '点击任意一句转写，播放器会跳到这句话对应的录音时间。',
  '你可以按自由分组整理录音，也可以从日历进入某一天的声音档案。',
  '搜索会同时匹配标题与转写正文，并保留命中的时间点。',
  '流式连接器每完成一句话就会推送一个片段，前端立即就能看到。',
  '非流式连接器会在整个文件处理完后，一次性返回所有转写片段。',
  '这个模拟连接器不会读取音频内容，只根据时长生成示例文字。',
]

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function buildSegments(durationMs) {
  const duration = durationMs > 0 ? durationMs : 32_000
  const count = Math.max(3, Math.min(12, Math.ceil(duration / 4200)))
  const slice = duration / count
  return Array.from({ length: count }, (_, index) => {
    const start = Math.round(index * slice)
    const end = Math.round(Math.min(duration, (index + 1) * slice - 120))
    return {
      start_ms: start,
      end_ms: Math.max(start + 500, end),
      text: SAMPLE_SENTENCES[index % SAMPLE_SENTENCES.length],
    }
  })
}

const app = Fastify({ logger: { level: process.env.LOG_LEVEL || 'info' } })
await app.register(multipart, { limits: { fileSize: 512 * 1024 * 1024, files: 1 } })

const capabilities = () => ({
  name: '声笺模拟连接器',
  description: '不进行真实识别，只按录音时长生成演示转写。',
  streaming: STREAMING,
  max_concurrency: MAX_CONCURRENCY,
  recommended_concurrency: RECOMMENDED_CONCURRENCY,
  language: 'zh',
})

app.get('/', async () => capabilities())
app.get('/health', async () => ({ ok: true }))
app.get('/transcribe', async () => capabilities())

async function handleTranscribe(request, reply) {
  const fields = {}
  for await (const part of request.parts()) {
    if (part.type === 'file') {
      await pipeline(part.file, new Writable({ write(_chunk, _encoding, callback) { callback() } }))
    } else {
      fields[part.fieldname] = part.value
    }
  }

  const durationMs = Number(fields.duration_ms) || 0
  const wantsStream = String(fields.stream) === 'true' && STREAMING
  const segments = buildSegments(durationMs)
  const language = fields.language || 'zh'

  if (!wantsStream) {
    await sleep(900)
    return {
      language,
      duration_ms: durationMs || segments.at(-1)?.end_ms || 0,
      segments,
    }
  }

  reply.hijack()
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  reply.raw.write('retry: 3000\n\n')

  try {
    for (const segment of segments) {
      reply.raw.write(`event: segment\ndata: ${JSON.stringify({ type: 'segment', ...segment })}\n\n`)
      await sleep(650)
    }
    reply.raw.write(`event: done\ndata: ${JSON.stringify({
      type: 'done',
      language,
      duration_ms: durationMs || segments.at(-1)?.end_ms || 0,
    })}\n\n`)
    reply.raw.end()
  } catch {
    reply.raw.end()
  }
  return reply
}

// 连接器 URL 同时支持根路径与 /transcribe：GET 读能力，POST 接收音频。
app.post('/', handleTranscribe)
app.post('/transcribe', handleTranscribe)

try {
  await app.listen({ host: HOST, port: PORT })
  app.log.info(`模拟连接器：http://${HOST}:${PORT}（streaming=${STREAMING}）`)
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
