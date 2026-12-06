import { createReadStream } from 'node:fs'
import { open, stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'

const MAX_RESPONSE_SNIPPET = 1200
const IDLE_TIMEOUT_MS = 180_000
const CONNECT_TIMEOUT_MS = 60_000
const MAX_JOB_MS = 45 * 60_000
// Budget for the upload + "waiting for response headers" phase. Non-streaming
// recognisers usually only reply after processing the whole file, so this phase
// must not reuse the 3-minute streaming idle timer.
const RESPONSE_HEADER_TIMEOUT_MS = 10 * 60_000
const UPLOAD_MIN_BYTES_PER_SEC = 128 * 1024
const MAX_DISCOVERY_BYTES = 256 * 1024
const MAX_JSON_RESPONSE_BYTES = 8 * 1024 * 1024
const MAX_TEXT_RESPONSE_BYTES = 2 * 1024 * 1024
const MAX_BUFFERED_STREAM_TEXT_BYTES = 2 * 1024 * 1024

export function responseHeaderBudgetMs(sizeBytes) {
  const uploadMs = Number.isFinite(sizeBytes) && sizeBytes > 0 ? Math.round((sizeBytes / UPLOAD_MIN_BYTES_PER_SEC) * 1000) : 0
  return Math.min(MAX_JOB_MS, Math.max(RESPONSE_HEADER_TIMEOUT_MS, uploadMs + CONNECT_TIMEOUT_MS))
}

export function connectorHeaders(connector, { accept = 'application/json, text/event-stream' } = {}) {
  const headers = { Accept: accept }
  if (connector.auth_type === 'bearer' && connector.auth_token) {
    headers.Authorization = `Bearer ${connector.auth_token}`
  }
  if (connector.auth_type === 'header' && connector.auth_token) {
    headers[connector.auth_header || 'X-API-Key'] = connector.auth_token
  }
  return headers
}

function snippet(text, limit = MAX_RESPONSE_SNIPPET) {
  if (!text) return ''
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

async function readTextResponseLimited(response, maxBytes, { allowTruncatedJson = false, onActivity = null } = {}) {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let total = 0
  let text = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (onActivity) onActivity()
    total += value.byteLength
    if (total > maxBytes) {
      if (allowTruncatedJson) {
        text += decoder.decode(value, { stream: true })
        await reader.cancel().catch(() => {})
        return text
      }
      await reader.cancel().catch(() => {})
      throw new Error(`连接器返回内容过大（超过 ${maxBytes} 字节）`)
    }
    text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()
  return text
}

async function readJsonResponseLimited(response, maxBytes, onActivity = null) {
  const text = await readTextResponseLimited(response, maxBytes, { onActivity })
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('连接器返回的不是有效 JSON')
  }
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function normalizeCapabilities(payload) {
  const root = payload && typeof payload === 'object' ? payload : {}
  const caps = root.capabilities && typeof root.capabilities === 'object' ? root.capabilities : root
  const max = Math.max(1, Math.round(numberOrNull(caps.max_concurrency ?? caps.maxConcurrency ?? caps.maxConcurrent) ?? 1))
  const recommendedRaw = numberOrNull(caps.recommended_concurrency ?? caps.recommendedConcurrency ?? caps.recommendedConcurrent) ?? 1
  const recommended = Math.min(max, Math.max(1, Math.round(recommendedRaw)))
  const streamingValue = caps.streaming ?? caps.supports_streaming ?? caps.supportsStreaming
  return {
    name: typeof (root.name || caps.name) === 'string' ? root.name || caps.name : '',
    maxConcurrency: max,
    recommendedConcurrency: recommended,
    streaming: streamingValue === true || streamingValue === 1 || streamingValue === 'true',
    language: typeof (caps.language || root.language) === 'string' ? caps.language || root.language : '',
  }
}

export async function discoverConnector(connector) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('连接器能力读取超时')), 12_000)
  try {
    const response = await fetch(connector.url, {
      method: 'GET',
      headers: connectorHeaders(connector),
      signal: controller.signal,
      redirect: 'follow',
    })
    const text = await readTextResponseLimited(response, MAX_DISCOVERY_BYTES)
    if (!response.ok) {
      throw new Error(`连接器返回 HTTP ${response.status}${text ? `：${snippet(text, 300)}` : ''}`)
    }
    let payload
    try {
      payload = JSON.parse(text)
    } catch {
      throw new Error('连接器返回的不是 JSON 能力声明')
    }
    return {
      ok: true,
      status: response.status,
      ...normalizeCapabilities(payload),
    }
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('连接器能力读取超时')
    throw new Error(error?.message || '无法连接连接器')
  } finally {
    clearTimeout(timer)
  }
}

function normalizeSegment(raw, fallbackStartMs = 0, durationMs = 0) {
  if (!raw || typeof raw !== 'object') return null
  const textValue = raw.text ?? raw.transcript ?? raw.content ?? raw.sentence ?? ''
  const text = String(textValue).trim()
  if (!text) return null

  let startMs = numberOrNull(raw.start_ms ?? raw.startMs ?? raw.start_time_ms ?? raw.startTimeMs)
  if (startMs === null) {
    const start = numberOrNull(raw.start ?? raw.start_time ?? raw.startTime)
    if (start !== null) startMs = start * 1000
  }
  if (startMs === null) startMs = fallbackStartMs

  let endMs = numberOrNull(raw.end_ms ?? raw.endMs ?? raw.end_time_ms ?? raw.endTimeMs)
  if (endMs === null) {
    const end = numberOrNull(raw.end ?? raw.end_time ?? raw.endTime)
    if (end !== null) endMs = end * 1000
  }

  startMs = Math.max(0, Math.round(startMs))
  if (endMs === null || !Number.isFinite(endMs) || endMs <= startMs) {
    endMs = startMs + Math.max(700, Math.min(5000, text.length * 180))
  }
  if (durationMs > 0) {
    startMs = Math.min(startMs, Math.max(0, durationMs - 100))
    endMs = Math.min(Math.max(endMs, startMs + 200), Math.max(startMs + 200, durationMs))
  }
  return {
    startMs,
    endMs: Math.round(endMs),
    text,
  }
}

function collectPayloadSegments(payload, state) {
  const found = []
  if (!payload) return found
  if (Array.isArray(payload)) {
    for (const item of payload) found.push(...collectPayloadSegments(item, state))
    return found
  }
  if (typeof payload !== 'object') return found

  if (payload.error) {
    const message = typeof payload.error === 'string' ? payload.error : payload.error.message
    if (message) state.error = message
  }
  if (payload.type === 'error') {
    state.error = payload.message || payload.error || '连接器返回错误'
  }

  const duration = numberOrNull(payload.duration_ms ?? payload.durationMs)
  if (duration !== null) state.durationMs = Math.max(0, Math.round(duration))
  else {
    const durationSec = numberOrNull(payload.duration)
    if (durationSec !== null) state.durationMs = Math.max(0, Math.round(durationSec * 1000))
  }
  if (typeof payload.language === 'string' && payload.language) state.language = payload.language

  if (Array.isArray(payload.segments)) {
    for (const segment of payload.segments) {
      const normalized = normalizeSegment(segment, state.lastEndMs, state.durationMs)
      if (normalized) found.push(normalized)
    }
  }
  if (payload.segment) {
    const normalized = normalizeSegment(payload.segment, state.lastEndMs, state.durationMs)
    if (normalized) found.push(normalized)
  }
  if (payload.result && typeof payload.result === 'object') {
    found.push(...collectPayloadSegments(payload.result, state))
  }
  if (payload.data && typeof payload.data === 'object') {
    found.push(...collectPayloadSegments(payload.data, state))
  }

  const looksLikeSegment =
    (payload.text !== undefined || payload.transcript !== undefined || payload.content !== undefined) &&
    payload.type !== 'done' &&
    payload.type !== 'status'
  if (looksLikeSegment) {
    const normalized = normalizeSegment(payload, state.lastEndMs, state.durationMs)
    if (normalized) found.push(normalized)
  }
  return found
}

async function emitSegments(segments, state, onSegment) {
  for (const segment of segments) {
    const key = `${segment.startMs}:${segment.endMs}:${segment.text}`
    if (state.seen.has(key)) continue
    state.seen.add(key)
    state.segments.push(segment)
    state.lastEndMs = Math.max(state.lastEndMs, segment.endMs)
    await onSegment(segment)
  }
}

async function handleJsonPayload(payload, state, onSegment) {
  const segments = collectPayloadSegments(payload, state)
  if (state.error) throw new Error(state.error)
  await emitSegments(segments, state, onSegment)
}

function parseJsonLines(raw) {
  const payloads = []
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith(':') || trimmed.startsWith('event:')) continue
    const data = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed
    if (!data || data === '[DONE]') continue
    try {
      payloads.push(JSON.parse(data))
    } catch {
      // Ignore non-JSON keep-alive lines.
    }
  }
  return payloads
}

async function consumeSse(response, state, onSegment, onActivity) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let dataLines = []

  const dispatch = async () => {
    if (!dataLines.length) return
    const data = dataLines.join('\n').trim()
    dataLines = []
    if (!data || data === '[DONE]') return
    let payload
    try {
      payload = JSON.parse(data)
    } catch {
      return
    }
    await handleJsonPayload(payload, state, onSegment)
  }

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    onActivity()
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const line of lines) {
      if (line === '') {
        await dispatch()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).replace(/^ /, ''))
      }
    }
  }
  buffer += decoder.decode()
  if (buffer) {
    if (buffer.startsWith('data:')) dataLines.push(buffer.slice(5).replace(/^ /, ''))
    else dataLines.push(buffer)
  }
  await dispatch()
}

async function consumeLines(response, state, onSegment, onActivity) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let raw = ''
  let rawBytes = 0
  let parsedAny = false

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    onActivity()
    rawBytes += value.byteLength
    const chunk = decoder.decode(value, { stream: true })
    if (!parsedAny && rawBytes <= MAX_BUFFERED_STREAM_TEXT_BYTES) {
      raw += chunk
    }
    buffer += chunk
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith(':') || trimmed.startsWith('event:')) continue
      const data = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed
      if (!data || data === '[DONE]') continue
      let payload
      try {
        payload = JSON.parse(data)
      } catch {
        // A pretty-printed JSON body is handled after the stream ends.
        continue
      }
      parsedAny = true
      await handleJsonPayload(payload, state, onSegment)
    }
  }
  const tail = decoder.decode()
  buffer += tail
  if (!parsedAny && rawBytes <= MAX_BUFFERED_STREAM_TEXT_BYTES) raw += tail
  if (buffer.trim()) {
    let payload
    try {
      payload = JSON.parse(buffer)
    } catch {
      payload = null
    }
    if (payload !== null) {
      parsedAny = true
      await handleJsonPayload(payload, state, onSegment)
    }
  }
  if (!parsedAny && !state.segments.length) {
    if (rawBytes > MAX_BUFFERED_STREAM_TEXT_BYTES) {
      throw new Error('连接器返回内容过大，无法作为 JSON 解析')
    }
    try {
      const payload = JSON.parse(raw)
      await handleJsonPayload(payload, state, onSegment)
    } catch {
      // ignore
    }
  }
}

async function buildUploadBody(filePath, options) {
  const fileInfo = await stat(filePath)
  const filename = options.filename || path.basename(filePath)
  const mimeType = options.mimeType || 'application/octet-stream'
  const canStream = typeof Readable.toWeb === 'function'

  if (!canStream) {
    // Fallback for runtimes without stream-to-web conversion.
    const handle = await open(filePath, 'r')
    try {
      const buffer = Buffer.allocUnsafe(fileInfo.size)
      await handle.read(buffer, 0, fileInfo.size, 0)
      const form = new FormData()
      form.append('file', new Blob([buffer], { type: mimeType }), filename)
      form.append('stream', String(Boolean(options.streaming)))
      form.append('duration_ms', String(options.durationMs || 0))
      form.append('recording_id', options.recordingId || '')
      if (options.language) form.append('language', options.language)
      return { body: form, duplex: undefined, size: fileInfo.size }
    } finally {
      await handle.close()
    }
  }

  const form = new FormData()
  const fileStream = Readable.toWeb(createReadStream(filePath))
  form.append('file', new File([fileStream], filename, { type: mimeType }))
  form.append('stream', String(Boolean(options.streaming)))
  form.append('duration_ms', String(options.durationMs || 0))
  form.append('recording_id', options.recordingId || '')
  if (options.language) form.append('language', options.language)
  return { body: form, duplex: 'half', size: fileInfo.size }
}

export async function transcribeWithConnector(connector, filePath, options, onSegment) {
  const { body, duplex, size } = await buildUploadBody(filePath, {
    ...options,
    streaming: Boolean(connector.streaming),
  })

  const controller = new AbortController()
  let idleTimer = null
  let responseTimer = null
  let maxTimer = null

  const armIdle = () => {
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => controller.abort(new Error('连接器长时间没有响应')), IDLE_TIMEOUT_MS)
  }

  // Phase 1: uploading the file and waiting for the response headers. The budget
  // scales with the file size instead of using the fixed streaming idle timeout.
  responseTimer = setTimeout(() => controller.abort(new Error('连接器上传或等待响应超时')), responseHeaderBudgetMs(size))
  maxTimer = setTimeout(() => controller.abort(new Error('连接器处理超时')), MAX_JOB_MS)

  try {
    const response = await fetch(connector.url, {
      method: connector.method || 'POST',
      headers: connectorHeaders(connector),
      body,
      duplex,
      signal: controller.signal,
      redirect: 'follow',
    })

    // Phase 2: the response is flowing; switch to an idle timer that every chunk resets.
    clearTimeout(responseTimer)
    responseTimer = null
    armIdle()

    if (!response.ok) {
      const text = await readTextResponseLimited(response, MAX_TEXT_RESPONSE_BYTES, { onActivity: armIdle }).catch(() => '')
      throw new Error(`连接器返回 HTTP ${response.status}${text ? `：${snippet(text)}` : ''}`)
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase()
    const state = {
      segments: [],
      durationMs: options.durationMs || 0,
      language: options.language || '',
      lastEndMs: 0,
      seen: new Set(),
      error: null,
    }

    const jsonResponse = contentType.includes('application/json')
    if (jsonResponse) {
      const payload = await readJsonResponseLimited(response, MAX_JSON_RESPONSE_BYTES, armIdle)
      await handleJsonPayload(payload, state, onSegment)
    } else if (contentType.includes('text/event-stream')) {
      await consumeSse(response, state, onSegment, armIdle)
    } else if (connector.streaming) {
      await consumeLines(response, state, onSegment, armIdle)
    } else {
      // A non-streaming connector should return JSON. Be forgiving with text/plain JSON.
      const raw = await readTextResponseLimited(response, MAX_TEXT_RESPONSE_BYTES, { onActivity: armIdle })
      let payload
      try {
        payload = JSON.parse(raw)
      } catch {
        throw new Error('连接器返回的内容不是有效 JSON')
      }
      await handleJsonPayload(payload, state, onSegment)
    }

    if (state.error) throw new Error(state.error)
    if (!jsonResponse && !state.segments.length) {
      throw new Error('连接器没有返回任何转写片段')
    }
    return {
      segments: state.segments,
      durationMs: state.durationMs,
      language: state.language,
    }
  } catch (error) {
    if (error?.name === 'AbortError') {
      const reason = error?.cause?.message || error?.message
      throw new Error(reason && reason !== 'This operation was aborted' ? reason : '连接器请求超时或被中止')
    }
    if (error instanceof TypeError && error.message === 'fetch failed') {
      const detail = error.cause?.code || error.cause?.message
      throw new Error(detail ? `无法连接连接器（${detail}）` : '无法连接连接器')
    }
    throw error instanceof Error ? error : new Error(String(error))
  } finally {
    clearTimeout(idleTimer)
    clearTimeout(responseTimer)
    clearTimeout(maxTimer)
  }
}
