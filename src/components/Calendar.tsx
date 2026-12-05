import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { useSession } from '../context/SessionContext'
import {
  addMonths,
  buildMonthGrid,
  dateKey,
  formatMonth,
  isSameMonth,
  monthGridRange,
  parseDateKey,
  todayKey,
  weekdayLabels,
} from '../lib/format'
import type { CalendarDay } from '../types'

export function Calendar({ selectedDate, onSelect }: { selectedDate: string; onSelect: (date: string) => void }) {
  const { session } = useSession()
  const initial = selectedDate ? parseDateKey(selectedDate) : new Date()
  const [viewMonth, setViewMonth] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1))
  const [days, setDays] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!selectedDate) return
    const date = parseDateKey(selectedDate)
    setViewMonth(current =>
      current.getFullYear() === date.getFullYear() && current.getMonth() === date.getMonth()
        ? current
        : new Date(date.getFullYear(), date.getMonth(), 1),
    )
  }, [selectedDate])

  useEffect(() => {
    if (!session?.canRead) {
      setDays({})
      return
    }
    let cancelled = false
    const range = monthGridRange(viewMonth.getFullYear(), viewMonth.getMonth())
    setLoading(true)
    api
      .get<{ days: CalendarDay[] }>(`/api/calendar?from=${range.from}&to=${range.to}`)
      .then(data => {
        if (cancelled) return
        const map: Record<string, number> = {}
        for (const day of data.days) map[day.date] = day.count
        setDays(map)
      })
      .catch(() => {
        if (!cancelled) setDays({})
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [session?.canRead, viewMonth])

  const grid = useMemo(
    () => buildMonthGrid(viewMonth.getFullYear(), viewMonth.getMonth()),
    [viewMonth],
  )
  const today = todayKey()
  const monthTotal = grid.reduce(
    (total, date) => (isSameMonth(date, viewMonth.getFullYear(), viewMonth.getMonth()) ? total + (days[dateKey(date)] || 0) : total),
    0,
  )

  return (
    <section className={`calendar-card ${loading ? 'calendar-card--loading' : ''}`} aria-label="录音日历">
      <div className="calendar-card__head">
        <div>
          <span className="eyebrow">CALENDAR</span>
          <h3>{formatMonth(viewMonth.getFullYear(), viewMonth.getMonth())}</h3>
        </div>
        <div className="calendar-card__nav">
          <button
            className="icon-button"
            onClick={() => setViewMonth(current => addMonths(current, -1))}
            aria-label="上个月"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-button"
            onClick={() => setViewMonth(current => addMonths(current, 1))}
            aria-label="下个月"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="calendar-card__meta">
        <span>{monthTotal > 0 ? `本月 ${monthTotal} 条录音` : '本月还没有录音'}</span>
        <button
          className="text-button"
          onClick={() => {
            const now = new Date()
            setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1))
            onSelect(today)
          }}
        >
          回到今天
        </button>
      </div>

      <div className="calendar-grid calendar-grid--weekdays" aria-hidden="true">
        {weekdayLabels().map(day => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {grid.map(date => {
          const key = dateKey(date)
          const count = days[key] || 0
          const inMonth = isSameMonth(date, viewMonth.getFullYear(), viewMonth.getMonth())
          const isToday = key === today
          const isSelected = key === selectedDate
          return (
            <button
              key={key}
              type="button"
              className={[
                'calendar-day',
                inMonth ? '' : 'calendar-day--outside',
                isToday ? 'calendar-day--today' : '',
                isSelected ? 'calendar-day--selected' : '',
                count > 0 ? 'calendar-day--has-recordings' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelect(key)}
              aria-pressed={isSelected}
              aria-label={`${date.getMonth() + 1}月${date.getDate()}日${count ? `，${count} 条录音` : ''}`}
              title={count ? `${count} 条录音` : '没有录音'}
            >
              <span>{date.getDate()}</span>
              {count > 0 && <span className="calendar-day__count">{count > 9 ? '9+' : count}</span>}
            </button>
          )
        })}
      </div>

      <div className="calendar-card__legend">
        <span>
          <i className="legend-dot" /> 有录音
        </span>
        <span>
          <i className="legend-ring" /> 今天
        </span>
      </div>
    </section>
  )
}
