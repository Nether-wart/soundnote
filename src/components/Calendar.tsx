import { Button, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons'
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
import { Panel, PanelBody, PanelHeader } from './ui'

const useStyles = makeStyles({
  meta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: '12px',
    paddingBottom: '12px',
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
  },
  weekdays: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    paddingBottom: '6px',
    color: tokens.colorNeutralForeground4,
    fontSize: '11px',
    fontWeight: tokens.fontWeightSemibold,
    textAlign: 'center',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    rowGap: '4px',
    columnGap: '4px',
  },
  day: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: '1px',
    minHeight: '42px',
    paddingTop: '4px',
    paddingBottom: '4px',
    fontSize: '13px',
    fontFamily: tokens.fontFamilyBase,
    color: tokens.colorNeutralForeground2,
    backgroundColor: 'transparent',
    border: '1px solid transparent',
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    transitionProperty: 'background-color, color, border-color',
    transitionDuration: '0.12s',
    ':hover': {
      color: tokens.colorNeutralForeground1,
      backgroundColor: tokens.colorNeutralBackground3Hover,
    },
  },
  outside: {
    color: tokens.colorNeutralForeground4,
    opacity: '0.45',
  },
  today: {
    border: `1px solid ${tokens.colorBrandStroke1}`,
  },
  selected: {
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundColor: tokens.colorBrandBackground,
    ':hover': {
      color: tokens.colorNeutralForegroundOnBrand,
      backgroundColor: tokens.colorBrandBackgroundHover,
    },
  },
  has: {
    fontWeight: tokens.fontWeightSemibold,
  },
  count: {
    fontSize: '9px',
    lineHeight: '10px',
    paddingTop: '1px',
    paddingBottom: '1px',
    paddingLeft: '4px',
    paddingRight: '4px',
    color: tokens.colorBrandForeground2,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: '999px',
  },
  countSelected: {
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  legend: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '16px',
    paddingTop: '14px',
    color: tokens.colorNeutralForeground3,
    fontSize: '11px',
  },
  legendItem: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
  },
  legendDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: tokens.colorBrandBackground,
  },
  legendRing: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    border: `1px solid ${tokens.colorBrandStroke1}`,
  },
  loading: {
    opacity: '0.55',
    transitionProperty: 'opacity',
    transitionDuration: '0.2s',
  },
})

export function Calendar({
  selectedDate,
  onSelect,
}: {
  selectedDate: string
  onSelect: (date: string) => void
}) {
  const styles = useStyles()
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
    (total, date) =>
      isSameMonth(date, viewMonth.getFullYear(), viewMonth.getMonth()) ? total + (days[dateKey(date)] || 0) : total,
    0,
  )

  return (
    <Panel>
      <PanelHeader
        eyebrow="CALENDAR"
        title={formatMonth(viewMonth.getFullYear(), viewMonth.getMonth())}
        actions={
          <>
            <Button
              appearance="subtle"
              aria-label="上个月"
              icon={<ChevronLeftRegular />}
              onClick={() => setViewMonth(current => addMonths(current, -1))}
            />
            <Button
              appearance="subtle"
              aria-label="下个月"
              icon={<ChevronRightRegular />}
              onClick={() => setViewMonth(current => addMonths(current, 1))}
            />
          </>
        }
      />
      <PanelBody>
        <div className={styles.meta}>
          <Text size={200}>{monthTotal > 0 ? `本月 ${monthTotal} 条录音` : '本月还没有录音'}</Text>
          <Button
            appearance="transparent"
            size="small"
            onClick={() => {
              const now = new Date()
              setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1))
              onSelect(today)
            }}
          >
            回到今天
          </Button>
        </div>

        <div className={styles.weekdays} aria-hidden="true">
          {weekdayLabels().map(day => (
            <span key={day}>{day}</span>
          ))}
        </div>

        <div className={mergeClasses(styles.grid, loading && styles.loading)}>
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
                className={mergeClasses(
                  styles.day,
                  !inMonth && styles.outside,
                  isToday && styles.today,
                  isSelected && styles.selected,
                  count > 0 && styles.has,
                )}
                onClick={() => onSelect(key)}
                aria-pressed={isSelected}
                aria-label={`${date.getMonth() + 1}月${date.getDate()}日${count ? `，${count} 条录音` : ''}`}
                title={count ? `${count} 条录音` : '没有录音'}
              >
                <span>{date.getDate()}</span>
                {count > 0 && (
                  <span className={mergeClasses(styles.count, isSelected && styles.countSelected)}>
                    {count > 9 ? '9+' : count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <i className={styles.legendDot} /> 有录音
          </span>
          <span className={styles.legendItem}>
            <i className={styles.legendRing} /> 今天
          </span>
        </div>
      </PanelBody>
    </Panel>
  )
}
