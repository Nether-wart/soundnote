import {
  Archive,
  AudioLines,
  CalendarDays,
  Clock3,
  Folder,
  Mic,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, qs } from '../api'
import { Calendar } from '../components/Calendar'
import { EmptyState, Spinner } from '../components/Feedback'
import { GroupChip, RecordingCard } from '../components/RecordingCard'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import {
  addDays,
  dateKey,
  formatDateLong,
  formatDateShort,
  formatDuration,
  greeting,
  todayKey,
} from '../lib/format'
import type { RecordingListResponse, Stats } from '../types'

export function HomePage() {
  const { session } = useSession()
  const { groups } = useLibrary()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedDate = searchParams.get('date') || ''
  const groupId = searchParams.get('group') || ''
  const [data, setData] = useState<RecordingListResponse | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const activeGroup = groups.find(group => group.id === groupId)

  useEffect(() => {
    if (!session?.canRead) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      api.get<RecordingListResponse>(`/api/recordings${qs({ date: selectedDate, groupId, limit: 100 })}`),
      api.get<Stats>(`/api/stats${qs({ today: todayKey() })}`),
    ])
      .then(([recordings, nextStats]) => {
        if (cancelled) return
        setData(recordings)
        setStats(nextStats)
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : '读取录音失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [session?.canRead, selectedDate, groupId])

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  const recentDays = useMemo(() => {
    const map = new Map(stats?.recentDays.map(day => [day.date, day.count]) || [])
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(new Date(), index - 6)
      const key = dateKey(date)
      return { date, key, count: map.get(key) || 0 }
    })
  }, [stats])
  const maxRecent = Math.max(1, ...recentDays.map(day => day.count))

  const heading = activeGroup
    ? activeGroup.name
    : selectedDate
      ? formatDateLong(selectedDate)
      : '全部声音'
  const subheading = activeGroup
    ? `分组内共 ${data?.total ?? activeGroup.recordingCount} 条录音`
    : selectedDate
      ? `${data?.total ?? 0} 条录音被标记在这一天`
      : '按时间倒序排列的全部录音'

  return (
    <div className="page home-page">
      <header className="page-heading home-heading">
        <div>
          <span className="eyebrow">
            <Sparkles size={14} />
            YOUR VOICE ARCHIVE
          </span>
          <h1>
            {greeting()}
            {session?.authenticated && session.user ? `，${session.user.username}` : ''}
          </h1>
          <p>
            {stats?.todayCount
              ? `今天已经留下 ${stats.todayCount} 段声音，共 ${formatDuration(stats.totalDurationMs)}。`
              : '今天还没有录音。按一下录音，把此刻留下。'}
          </p>
        </div>
        <div className="home-heading__actions">
          {session?.canWrite ? (
            <Link to="/record" className="button button--primary button--large">
              <Mic size={18} />
              录制新声音
            </Link>
          ) : (
            <Link to="/search" className="button button--ghost button--large">
              <Search size={18} />
              搜索档案
            </Link>
          )}
        </div>
      </header>

      <section className="stat-grid" aria-label="统计">
        <StatCard icon={Archive} label="录音总数" value={String(stats?.totalRecordings ?? 0)} suffix="条" tone="orange" />
        <StatCard icon={Clock3} label="声音总长" value={formatDuration(stats?.totalDurationMs ?? 0)} tone="teal" />
        <StatCard
          icon={AudioLines}
          label="已转写"
          value={String(stats?.transcribedCount ?? 0)}
          suffix={stats?.totalRecordings ? `/ ${stats.totalRecordings}` : '条'}
          tone="blue"
        />
        <StatCard icon={Folder} label="分组" value={String(stats?.groupCount ?? 0)} suffix="个" tone="plum" />
      </section>

      <div className="home-layout">
        <section className="recordings-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{selectedDate ? 'BY DATE' : activeGroup ? 'BY GROUP' : 'RECENT'}</span>
              <h2>{heading}</h2>
              <p>{subheading}</p>
            </div>
            <div className="panel-heading__actions">
              {activeGroup && (
                <button className="filter-chip" onClick={() => updateParam('group', '')} title="清除分组筛选">
                  <span className="filter-chip__dot" style={{ background: activeGroup.color }} />
                  {activeGroup.name}
                  <X size={13} />
                </button>
              )}
              {selectedDate && (
                <button className="filter-chip" onClick={() => updateParam('date', '')} title="清除日期筛选">
                  <CalendarDays size={13} />
                  {formatDateShort(selectedDate)}
                  <X size={13} />
                </button>
              )}
              {(selectedDate || activeGroup) && (
                <button
                  className="text-button"
                  onClick={() => {
                    setSearchParams({})
                  }}
                >
                  查看全部
                </button>
              )}
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}

          {loading ? (
            <div className="recording-list">
              {Array.from({ length: 4 }, (_, index) => (
                <div className="recording-skeleton" key={index}>
                  <span />
                  <div>
                    <i />
                    <i />
                  </div>
                </div>
              ))}
            </div>
          ) : data && data.items.length > 0 ? (
            <div className="recording-list">
              {data.items.map((recording, index) => (
                <RecordingCard
                  key={recording.id}
                  recording={recording}
                  showDate={!selectedDate}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={selectedDate ? CalendarDays : Archive}
              title={selectedDate ? '这一天还没有声音' : activeGroup ? '这个分组还是空的' : '还没有任何录音'}
              description={
                selectedDate
                  ? '换一个日期，或直接录下此刻。'
                  : '录制第一段声音后，它会带着转写文字出现在这里。'
              }
              action={
                session?.canWrite ? (
                  <Link to="/record" className="button button--primary">
                    <Mic size={16} />
                    去录音
                  </Link>
                ) : undefined
              }
            />
          )}
        </section>

        <aside className="home-aside">
          <Calendar selectedDate={selectedDate} onSelect={date => updateParam('date', date)} />

          <section className="mini-card">
            <div className="mini-card__head">
              <div>
                <span className="eyebrow">RHYTHM</span>
                <h3>最近七天</h3>
              </div>
              <span className="mini-card__total">
                {recentDays.reduce((sum, day) => sum + day.count, 0)} 条
              </span>
            </div>
            <div className="rhythm-chart" aria-label="最近七天录音数量">
              {recentDays.map(day => (
                <div className="rhythm-chart__item" key={day.key}>
                  <span className="rhythm-chart__bar-wrap">
                    <i
                      className="rhythm-chart__bar"
                      style={{ height: `${Math.max(8, (day.count / maxRecent) * 100)}%` }}
                      title={`${formatDateShort(day.key)} · ${day.count} 条`}
                    />
                  </span>
                  <span className={`rhythm-chart__label ${day.key === todayKey() ? 'rhythm-chart__label--today' : ''}`}>
                    {['日', '一', '二', '三', '四', '五', '六'][day.date.getDay()]}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {groups.length > 0 && (
            <section className="mini-card">
              <div className="mini-card__head">
                <div>
                  <span className="eyebrow">GROUPS</span>
                  <h3>自由分组</h3>
                </div>
                <Link to="/record" className="text-button">
                  管理
                </Link>
              </div>
              <div className="group-cloud">
                {groups.map(group => (
                  <button
                    key={group.id}
                    className="group-cloud__item"
                    onClick={() => updateParam('group', group.id)}
                  >
                    <GroupChip group={group} small />
                    <span>{group.recordingCount}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
  tone,
}: {
  icon: typeof Archive
  label: string
  value: string
  suffix?: string
  tone: string
}) {
  return (
    <div className={`stat-card stat-card--${tone}`}>
      <span className="stat-card__icon">
        <Icon size={18} />
      </span>
      <div>
        <span className="stat-card__label">{label}</span>
        <strong>
          {value}
          {suffix && <small>{suffix}</small>}
        </strong>
      </div>
    </div>
  )
}
