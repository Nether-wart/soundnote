import type { PrivacyMode, RecordingStatus } from '../types'

const pad = (value: number) => String(value).padStart(2, '0')

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseDateKey(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function todayKey(): string {
  return dateKey(new Date())
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1)
}

export function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const start = addDays(first, -offset)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export function monthGridRange(year: number, month: number): { from: string; to: string } {
  const grid = buildMonthGrid(year, month)
  return { from: dateKey(grid[0]), to: dateKey(grid[grid.length - 1]) }
}

export function isSameMonth(date: Date, year: number, month: number): boolean {
  return date.getFullYear() === year && date.getMonth() === month
}

function toDateKeyDate(value: string | Date): Date {
  if (value instanceof Date) return value
  if (typeof value !== 'string') return new Date(NaN)
  if (isDateKey(value)) return parseDateKey(value)
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return new Date(NaN)
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
}

function isDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function formatDateLong(value: string | Date): string {
  const date = toDateKeyDate(value)
  if (Number.isNaN(date.getTime())) return String(value ?? '')
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  return `${date.getMonth() + 1}月${date.getDate()}日 · ${weekdays[date.getDay()]}`
}

export function formatDateShort(value: string | Date): string {
  const date = toDateKeyDate(value)
  if (Number.isNaN(date.getTime())) return String(value ?? '')
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function formatMonth(year: number, month: number): string {
  return `${year}年${month + 1}月`
}

export function relativeDateLabel(value: string): string {
  const today = todayKey()
  const yesterday = dateKey(addDays(new Date(), -1))
  if (value === today) return '今天'
  if (value === yesterday) return '昨天'
  return formatDateShort(value)
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatTimeOfDay(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor((ms || 0) / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`
  return `${minutes}:${pad(seconds)}`
}

export function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '0 秒'
  if (ms < 1000) return '不足 1 秒'
  const total = Math.round(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) return `${hours} 小时 ${minutes} 分`
  if (minutes > 0) return `${minutes} 分 ${seconds} 秒`
  return `${seconds} 秒`
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

export function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 5) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromDateTimeLocal(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return new Date().toISOString()
  return date.toISOString()
}

export function statusLabel(status: RecordingStatus): string {
  const labels: Record<RecordingStatus, string> = {
    untranscribed: '未转写',
    queued: '排队中',
    processing: '转写中',
    completed: '已转写',
    failed: '转写失败',
  }
  return labels[status] || status
}

export function privacyLabel(mode: PrivacyMode): string {
  return mode === 'private' ? '私有' : mode === 'public_read' ? '公开只读' : '完全公开'
}

export function initials(name: string): string {
  return (name || '?').trim().slice(0, 2).toUpperCase()
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function pluralCount(count: number, suffix = '条'): string {
  return `${count} ${suffix}`
}

export function weekdayLabels(): string[] {
  return ['一', '二', '三', '四', '五', '六', '日']
}
