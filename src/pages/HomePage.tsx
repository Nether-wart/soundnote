import {
  Archive,
  AudioLines,
  CalendarDays,
  Clock3,
  Folder,
  Mic,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, qs } from '../api'
import { Calendar } from '../components/Calendar'
import { EmptyState } from '../components/Feedback'
import { GroupModal } from '../components/GroupModal'
import { RecordingCard } from '../components/RecordingCard'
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
  const { groups, connectors, refreshGroups, refreshConnectors } = useLibrary()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedDate = searchParams.get('date') || ''
  const groupId = searchParams.get('group') || ''
  const [data, setData] = useState<RecordingListResponse | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [runtime, setRuntime] = useState({ queued: 0, processing: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [groupModal, setGroupModal] = useState(false)

  const activeGroup = groups.find(group => group.id === groupId)
  const enabledConnectors = connectors.filter(connector => connector.enabled)

  const loadRuntime = useCallback(async () => {
    if (!session?.canRead) return
    try {
      const [queued, processing] = await Promise.all([
        api.get<RecordingListResponse>(`/api/recordings${qs({ status: 'queued', limit: 1 })}`),
        api.get<RecordingListResponse>(`/api/recordings${qs({ status: 'processing', limit: 1 })}`),
      ])
      setRuntime({ queued: queued.total, processing: processing.total })
    } catch {
      // The runtime panel is informational; keep the last known values.
    }
  }, [session?.canRead])

  useEffect(() => {
    void loadRuntime()
  }, [loadRuntime])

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

  const refreshRuntime = () => {
    void refreshConnectors()
    void loadRuntime()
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
        <div className="page-heading__actions">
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

      <div className="dashboard-grid">
        <div className="dashboard-main">
          <Calendar selectedDate={selectedDate} onSelect={date => updateParam('date', date)} />

          <section className="panel recent-panel">
            <div className="panel__head">
              <div>
                <span className="eyebrow">{selectedDate ? 'BY DATE' : activeGroup ? 'BY GROUP' : 'RECENT'}</span>
                <h2>{heading}</h2>
                <p>{subheading}</p>
              </div>
              <div className="panel__head-actions">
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
                  <button className="text-button" onClick={() => setSearchParams({})}>
                    查看全部
                  </button>
                )}
              </div>
            </div>

            <div className="panel__body">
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
            </div>
          </section>
        </div>

        <aside className="dashboard-aside">
          <section className="panel runtime-panel">
            <div className="panel__head">
              <div>
                <span className="eyebrow">RUNTIME</span>
                <h2>运行状态</h2>
                <p>连接器与转写队列</p>
              </div>
              <button className="icon-button" onClick={refreshRuntime} aria-label="刷新运行状态" title="刷新运行状态">
                <RefreshCw size={16} />
              </button>
            </div>
            <div className="panel__body runtime-body">
              <div className="runtime-list">
                <div className="runtime-row">
                  <span className="runtime-row__icon runtime-row__icon--success">
                    <Server size={15} />
                  </span>
                  <span className="runtime-row__label">在线连接器</span>
                  <strong>{enabledConnectors.length}</strong>
                </div>
                <div className="runtime-row">
                  <span className="runtime-row__icon runtime-row__icon--warning">
                    <Clock3 size={15} />
                  </span>
                  <span className="runtime-row__label">队列中</span>
                  <strong>{runtime.queued}</strong>
                </div>
                <div className="runtime-row">
                  <span className="runtime-row__icon">
                    <Radio size={15} />
                  </span>
                  <span className="runtime-row__label">转写中</span>
                  <strong>{runtime.processing}</strong>
                </div>
              </div>
              <Link to="/connectors" className="button button--ghost button--wide runtime-manage">
                管理连接器
              </Link>
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">
              <div>
                <span className="eyebrow">OVERVIEW</span>
                <h2>声音总览</h2>
              </div>
            </div>
            <div className="panel__body">
              <div className="stat-rows">
                <div className="stat-row">
                  <Archive size={16} />
                  <span className="stat-row__label">录音总数</span>
                  <span className="stat-row__value">
                    {stats?.totalRecordings ?? 0}
                    <small>条</small>
                  </span>
                </div>
                <div className="stat-row">
                  <Clock3 size={16} />
                  <span className="stat-row__label">声音总长</span>
                  <span className="stat-row__value">{formatDuration(stats?.totalDurationMs ?? 0)}</span>
                </div>
                <div className="stat-row">
                  <AudioLines size={16} />
                  <span className="stat-row__label">已转写</span>
                  <span className="stat-row__value">
                    {stats?.transcribedCount ?? 0}
                    <small>/ {stats?.totalRecordings ?? 0} 条</small>
                  </span>
                </div>
                <div className="stat-row">
                  <Folder size={16} />
                  <span className="stat-row__label">自由分组</span>
                  <span className="stat-row__value">
                    {stats?.groupCount ?? 0}
                    <small>个</small>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="panel rhythm-card">
            <div className="panel__head">
              <div>
                <span className="eyebrow">RHYTHM</span>
                <h2>最近七天</h2>
              </div>
              <span className="setting-row__value setting-row__value--muted">
                {recentDays.reduce((sum, day) => sum + day.count, 0)} 条
              </span>
            </div>
            <div className="panel__body">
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
            </div>
          </section>

          {(groups.length > 0 || session?.canWrite) && (
            <section className="panel">
              <div className="panel__head">
                <div>
                  <span className="eyebrow">GROUPS</span>
                  <h2>自由分组</h2>
                </div>
                <div className="panel__head-actions">
                  {session?.canWrite && (
                    <button
                      className="icon-button"
                      onClick={() => setGroupModal(true)}
                      aria-label="新建分组"
                      title="新建分组"
                    >
                      <Plus size={16} />
                    </button>
                  )}
                  <Link to="/groups" className="text-button">
                    管理
                  </Link>
                </div>
              </div>
              <div className="group-quick-list">
                {groups.length === 0 ? (
                  <p className="group-quick__empty">还没有分组。新建一个，把录音按场景归档。</p>
                ) : (
                  groups.map(group => (
                    <Link
                      key={group.id}
                      to={`/?group=${group.id}`}
                      className={`group-quick ${groupId === group.id ? 'group-quick--active' : ''}`}
                    >
                      <span className="group-quick__dot" style={{ background: group.color }} />
                      <span className="group-quick__name">{group.name}</span>
                      <span className="group-quick__count">{group.recordingCount}</span>
                    </Link>
                  ))
                )}
              </div>
            </section>
          )}
        </aside>
      </div>

      {groupModal && (
        <GroupModal
          onClose={() => setGroupModal(false)}
          onCreated={async () => {
            await refreshGroups()
            setGroupModal(false)
          }}
        />
      )}
    </div>
  )
}
