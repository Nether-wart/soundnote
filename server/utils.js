import { config } from './config.js'

export class HttpError extends Error {
  constructor(status, message, code = 'ERROR', details = null) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.statusCode = status
    this.code = code
    this.details = details
  }
}

export function nowIso() {
  return new Date().toISOString()
}

export function requireString(value, field, { min = 1, max = 500 } = {}) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} 必须是字符串`, 'INVALID_INPUT')
  }
  const trimmed = value.trim()
  if (trimmed.length < min || trimmed.length > max) {
    throw new HttpError(400, `${field} 长度需在 ${min}–${max} 个字符之间`, 'INVALID_INPUT')
  }
  return trimmed
}

export function optionalString(value, field, options = {}) {
  if (value === undefined || value === null || value === '') return ''
  return requireString(value, field, options)
}

export function parseInteger(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback
    throw new HttpError(400, `${field} 不能为空`, 'INVALID_INPUT')
  }
  const n = Number(value)
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${field} 必须是 ${min}–${max} 之间的整数`, 'INVALID_INPUT')
  }
  return n
}

export function isHttpUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function requireHttpUrl(value, field = 'URL') {
  const url = requireString(value, field, { min: 8, max: 2000 })
  if (!isHttpUrl(url)) {
    throw new HttpError(400, `${field} 必须是 http:// 或 https:// 地址`, 'INVALID_URL')
  }
  return url
}

export function isDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

export function requireDateString(value, field = '日期') {
  if (!isDateString(value)) {
    throw new HttpError(400, `${field} 格式应为 YYYY-MM-DD`, 'INVALID_DATE')
  }
  return value
}

export function parseDate(value, field = '日期时间', fallback = null) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== null) return fallback
    throw new HttpError(400, `${field} 不能为空`, 'INVALID_DATE')
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) {
    throw new HttpError(400, `${field} 不是有效时间`, 'INVALID_DATE')
  }
  return d.toISOString()
}

export function escapeLike(value) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

export function parseJson(value, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export function parseIdList(value, field = 'ID 列表') {
  const parsed = parseJson(value, value)
  if (!Array.isArray(parsed)) {
    throw new HttpError(400, `${field} 必须是数组`, 'INVALID_INPUT')
  }
  return [...new Set(parsed.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()))]
}

export function toSafeInt(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : fallback
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function fileExtensionFor(mimeType, originalName = '') {
  const byMime = {
    'audio/webm': '.webm',
    'audio/ogg': '.ogg',
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/flac': '.flac',
    'audio/aac': '.aac',
    'video/webm': '.webm',
    'video/mp4': '.mp4',
    'application/ogg': '.ogg',
  }
  const normalized = (mimeType || '').split(';')[0].trim().toLowerCase()
  if (byMime[normalized]) return byMime[normalized]
  const match = /\.([a-z0-9]{1,8})$/i.exec(originalName || '')
  return match ? `.${match[1].toLowerCase()}` : '.webm'
}

export function sanitizeFileName(name, fallback = 'recording') {
  const base = (name || '').split(/[\\/]/).pop() || fallback
  return base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 180) || fallback
}

export function displayTitleFromDate(iso) {
  const d = new Date(iso)
  const parts = new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const get = (type) => parts.find((p) => p.type === type)?.value || ''
  return `录音 · ${get('month')}月${get('day')}日 ${get('hour')}:${get('minute')}`
}

export function snippetAround(text, query, radius = 52) {
  const index = text.toLowerCase().indexOf(query.toLowerCase())
  if (index < 0) return text.length > radius * 2 ? `${text.slice(0, radius * 2)}…` : text
  const start = Math.max(0, index - radius)
  const end = Math.min(text.length, index + query.length + radius)
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

export function assert(condition, status, message, code = 'ERROR') {
  if (!condition) throw new HttpError(status, message, code)
}

export const configRef = config
