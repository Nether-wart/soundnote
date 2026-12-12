import { Button, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import {
  AddRegular,
  ArchiveRegular,
  ArrowRightRegular,
  ArrowSyncRegular,
  CalendarLtrRegular,
  ClockRegular,
  DismissRegular,
  FolderRegular,
  MicRegular,
  PulseRegular,
  SearchRegular,
  ServerRegular,
  SparkleRegular,
  SoundSourceRegular,
} from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, qs } from '../api'
import { Calendar } from '../components/Calendar'
import { GroupModal } from '../components/GroupModal'
import { RecordingCard, RecordingListSkeleton } from '../components/RecordingCard'
import { EmptyState, ErrorBar, Page, PageHeader, Panel, PanelBody, PanelHeader, Spinner } from '../components/ui'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import {
  addDays,
  dateKey,
  formatDateLong,
  formatDateShort,
  formatDuration,
  greeting,
  todayKey,
} from '../lib/format'
import type { RecordingListResponse, RecordingSummary, Stats } from '../types'

const useStyles = makeStyles({
  dashboard: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.65fr) minmax(280px, 1fr)',
    columnGap: '20px',
    rowGap: '20px',
    alignItems: 'start',
    '@media (max-width: 1080px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '20px',
    minWidth: 0,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '8px',
  },
  chipRow: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
    paddingTop: '3px',
    paddingBottom: '3px',
    paddingLeft: '10px',
    paddingRight: '10px',
    fontSize: '12px',
    fontFamily: tokens.fontFamilyBase,
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground4,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusCircular,
    cursor: 'pointer',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground4Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  chipDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
  },
  loadMore: {
    display: 'flex',
    justifyContent: 'center',
    paddingTop: '16px',
  },
  runtimeList: {
    display: 'flex',
    flexDirection: 'column',
  },
  runtimeRow: {
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '10px',
    paddingTop: '9px',
    paddingBottom: '9px',
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    ':last-child': {
      borderBottom: '0',
    },
  },
  runtimeIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '26px',
    height: '26px',
    fontSize: '15px',
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: tokens.borderRadiusMedium,
  },
  runtimeIconSuccess: {
    color: tokens.colorPaletteGreenForeground1,
    backgroundColor: tokens.colorPaletteGreenBackground1,
  },
  runtimeIconWarning: {
    color: tokens.colorPaletteMarigoldForeground1,
    backgroundColor: tokens.colorPaletteMarigoldBackground1,
  },
  runtimeIconBrand: {
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
  },
  runtimeLabel: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  runtimeValue: {
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground1,
  },
  runtimeFooter: {
    marginTop: '12px',
  },
  statRow: {
    display: 'grid',
    gridTemplateColumns: '20px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '10px',
    paddingTop: '9px',
    paddingBottom: '9px',
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    ':last-child': {
      borderBottom: '0',
    },
  },
  statIcon: {
    fontSize: '15px',
    color: tokens.colorNeutralForeground3,
  },
  statLabel: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  statValue: {
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground1,
  },
  statUnit: {
    marginLeft: '4px',
    fontSize: tokens.fontSizeBase100,
    fontWeight: tokens.fontWeightRegular,
    color: tokens.colorNeutralForeground4,
  },
  chart: {
    display: 'flex',
    alignItems: 'flex-end',
    columnGap: '8px',
    height: '88px',
    paddingTop: '6px',
  },
  chartItem: {
    display: 'flex',
    flex: '1 1 0',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: '6px',
    height: '100%',
    justifyContent: 'flex-end',
  },
  chartBarWrap: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexGrow: 1,
    width: '100%',
    height: '100%',
  },
  chartBar: {
    display: 'block',
    width: '68%',
    maxWidth: '26px',
    minHeight: '4px',
    backgroundColor: tokens.colorBrandBackground2,
    borderTopLeftRadius: '4px',
    borderTopRightRadius: '4px',
    transitionProperty: 'height',
    transitionDuration: '0.3s',
  },
  chartBarToday: {
    backgroundColor: tokens.colorBrandBackground,
  },
  chartLabel: {
    fontSize: '10px',
    color: tokens.colorNeutralForeground4,
  },
  chartLabelToday: {
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
  },
  groupList: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
  },
  groupLink: {
    display: 'grid',
    gridTemplateColumns: '10px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '10px',
    paddingTop: '8px',
    paddingBottom: '8px',
    paddingLeft: '8px',
    paddingRight: '8px',
    fontSize: '13px',
    color: tokens.colorNeutralForeground2,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': {
      color: tokens.colorNeutralForeground1,
      backgroundColor: tokens.colorSubtleBackgroundHover,
    },
  },
  groupLinkActive: {
    color: tokens.colorBrandForeground2,
    backgroundColor: tokens.colorBrandBackground2,
  },
  groupDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  groupCount: {
    fontSize: '11px',
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground4,
  },
  groupEmpty: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  textLink: {
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingLeft: '6px',
    paddingRight: '6px',
    fontSize: '12px',
    color: tokens.colorBrandForeground1,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': {
      textDecoration: 'underline',
    },
  },
})

export function HomePage() {
  const styles = useStyles()
  const { session } = useSession()
  const { groups, connectors, refreshGroups, refreshConnectors } = useLibrary()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedDate = searchParams.get('date') || ''
  const groupId = searchParams.get('group') || ''
  const [items, setItems] = useState<RecordingSummary[]>([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState<Stats | null>(null)
  const [runtime, setRuntime] = useState({ queued: 0, processing: 0 })
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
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
        setItems(recordings.items)
        setTotal(recordings.total)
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

  const loadMore = async () => {
    if (loadingMore || items.length >= total) return
    setLoadingMore(true)
    try {
      const next = await api.get<RecordingListResponse>(
        `/api/recordings${qs({ date: selectedDate, groupId, limit: 100, offset: items.length })}`,
      )
      setItems(current => {
        const seen = new Set(current.map(item => item.id))
        return [...current, ...next.items.filter(item => !seen.has(item.id))]
      })
      setTotal(next.total)
    } catch (err) {
      toast(err instanceof Error ? err.message : '加载更多失败', 'error')
    } finally {
      setLoadingMore(false)
    }
  }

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
    ? `分组内共 ${total || activeGroup.recordingCount} 条录音`
    : selectedDate
      ? `${total} 条录音被标记在这一天`
      : '按时间倒序排列的全部录音'
  const listEyebrow = selectedDate ? 'BY DATE' : activeGroup ? 'BY GROUP' : 'RECENT'
  const hasFilters = Boolean(selectedDate || activeGroup)

  return (
    <Page>
      <PageHeader
        eyebrow="YOUR VOICE ARCHIVE"
        eyebrowIcon={<SparkleRegular />}
        title={`${greeting()}${session?.authenticated && session.user ? `，${session.user.username}` : ''}`}
        description={
          stats?.todayCount
            ? `今天已经留下 ${stats.todayCount} 段声音，共 ${formatDuration(stats.totalDurationMs)}。`
            : '今天还没有录音。按一下录音，把此刻留下。'
        }
        actions={
          session?.canWrite ? (
            <Link to="/record">
              <Button appearance="primary" size="large" icon={<MicRegular />}>
                录制新声音
              </Button>
            </Link>
          ) : (
            <Link to="/search">
              <Button appearance="secondary" size="large" icon={<SearchRegular />}>
                搜索档案
              </Button>
            </Link>
          )
        }
      />

      <div className={styles.dashboard}>
        <div className={styles.column}>
          <Calendar selectedDate={selectedDate} onSelect={date => updateParam('date', date)} />

          <Panel>
            <PanelHeader
              eyebrow={listEyebrow}
              title={heading}
              description={subheading}
              actions={
                hasFilters ? (
                  <div className={styles.chipRow}>
                    {activeGroup && (
                      <button
                        className={styles.chip}
                        onClick={() => updateParam('group', '')}
                        title="清除分组筛选"
                      >
                        <span className={styles.chipDot} style={{ backgroundColor: activeGroup.color }} />
                        {activeGroup.name}
                        <DismissRegular style={{ fontSize: '12px' }} />
                      </button>
                    )}
                    {selectedDate && (
                      <button
                        className={styles.chip}
                        onClick={() => updateParam('date', '')}
                        title="清除日期筛选"
                      >
                        <CalendarLtrRegular style={{ fontSize: '13px' }} />
                        {formatDateShort(selectedDate)}
                        <DismissRegular style={{ fontSize: '12px' }} />
                      </button>
                    )}
                    <Button appearance="transparent" size="small" onClick={() => setSearchParams({})}>
                      查看全部
                    </Button>
                  </div>
                ) : undefined
              }
            />
            <PanelBody>
              {error && <ErrorBar message={error} />}

              {loading ? (
                <RecordingListSkeleton rows={4} />
              ) : items.length > 0 ? (
                <div className={styles.list}>
                  {items.map((recording, index) => (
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
                  icon={selectedDate ? <CalendarLtrRegular /> : <ArchiveRegular />}
                  title={
                    selectedDate ? '这一天还没有声音' : activeGroup ? '这个分组还是空的' : '还没有任何录音'
                  }
                  description={
                    selectedDate
                      ? '换一个日期，或直接录下此刻。'
                      : '录制第一段声音后，它会带着转写文字出现在这里。'
                  }
                  action={
                    session?.canWrite ? (
                      <Link to="/record">
                        <Button appearance="primary" icon={<MicRegular />}>
                          去录音
                        </Button>
                      </Link>
                    ) : undefined
                  }
                />
              )}

              {!loading && items.length < total && (
                <div className={styles.loadMore}>
                  <Button
                    appearance="secondary"
                    onClick={() => void loadMore()}
                    disabled={loadingMore}
                    icon={loadingMore ? <Spinner size={16} /> : <ArrowRightRegular />}
                  >
                    {loadingMore ? '正在加载…' : `加载更多（剩余 ${total - items.length} 条）`}
                  </Button>
                </div>
              )}
            </PanelBody>
          </Panel>
        </div>

        <aside className={styles.column}>
          <Panel>
            <PanelHeader
              eyebrow="RUNTIME"
              title="运行状态"
              description="连接器与转写队列"
              actions={
                <Button
                  appearance="subtle"
                  aria-label="刷新运行状态"
                  icon={<ArrowSyncRegular />}
                  onClick={refreshRuntime}
                />
              }
            />
            <PanelBody>
              <div className={styles.runtimeList}>
                <div className={styles.runtimeRow}>
                  <span className={mergeClasses(styles.runtimeIcon, styles.runtimeIconSuccess)}>
                    <ServerRegular />
                  </span>
                  <span className={styles.runtimeLabel}>在线连接器</span>
                  <strong className={styles.runtimeValue}>{enabledConnectors.length}</strong>
                </div>
                <div className={styles.runtimeRow}>
                  <span className={mergeClasses(styles.runtimeIcon, styles.runtimeIconWarning)}>
                    <ClockRegular />
                  </span>
                  <span className={styles.runtimeLabel}>队列中</span>
                  <strong className={styles.runtimeValue}>{runtime.queued}</strong>
                </div>
                <div className={styles.runtimeRow}>
                  <span className={mergeClasses(styles.runtimeIcon, styles.runtimeIconBrand)}>
                    <PulseRegular />
                  </span>
                  <span className={styles.runtimeLabel}>转写中</span>
                  <strong className={styles.runtimeValue}>{runtime.processing}</strong>
                </div>
              </div>
              <Link to="/connectors">
                <Button appearance="secondary" style={{ width: '100%', marginTop: '12px' }}>
                  管理连接器
                </Button>
              </Link>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader eyebrow="OVERVIEW" title="声音总览" />
            <PanelBody>
              <div className={styles.statRow}>
                <span className={styles.statIcon}>
                  <ArchiveRegular />
                </span>
                <span className={styles.statLabel}>录音总数</span>
                <span className={styles.statValue}>
                  {stats?.totalRecordings ?? 0}
                  <span className={styles.statUnit}>条</span>
                </span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statIcon}>
                  <ClockRegular />
                </span>
                <span className={styles.statLabel}>声音总长</span>
                <span className={styles.statValue}>{formatDuration(stats?.totalDurationMs ?? 0)}</span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statIcon}>
                  <SoundSourceRegular />
                </span>
                <span className={styles.statLabel}>已转写</span>
                <span className={styles.statValue}>
                  {stats?.transcribedCount ?? 0}
                  <span className={styles.statUnit}>/ {stats?.totalRecordings ?? 0} 条</span>
                </span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statIcon}>
                  <FolderRegular />
                </span>
                <span className={styles.statLabel}>自由分组</span>
                <span className={styles.statValue}>
                  {stats?.groupCount ?? 0}
                  <span className={styles.statUnit}>个</span>
                </span>
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader
              eyebrow="RHYTHM"
              title="最近七天"
              actions={
                <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>
                  {recentDays.reduce((sum, day) => sum + day.count, 0)} 条
                </Text>
              }
            />
            <PanelBody>
              <div className={styles.chart} aria-label="最近七天录音数量">
                {recentDays.map(day => (
                  <div className={styles.chartItem} key={day.key}>
                    <span className={styles.chartBarWrap}>
                      <i
                        className={mergeClasses(
                          styles.chartBar,
                          day.key === todayKey() && styles.chartBarToday,
                        )}
                        style={{ height: `${Math.max(6, (day.count / maxRecent) * 100)}%` }}
                        title={`${formatDateShort(day.key)} · ${day.count} 条`}
                      />
                    </span>
                    <span
                      className={mergeClasses(
                        styles.chartLabel,
                        day.key === todayKey() && styles.chartLabelToday,
                      )}
                    >
                      {['日', '一', '二', '三', '四', '五', '六'][day.date.getDay()]}
                    </span>
                  </div>
                ))}
              </div>
            </PanelBody>
          </Panel>

          {(groups.length > 0 || session?.canWrite) && (
            <Panel>
              <PanelHeader
                eyebrow="GROUPS"
                title="自由分组"
                actions={
                  <>
                    {session?.canWrite && (
                      <Button
                        appearance="subtle"
                        aria-label="新建分组"
                        icon={<AddRegular />}
                        onClick={() => setGroupModal(true)}
                      />
                    )}
                    <Link to="/groups" className={styles.textLink}>
                      管理
                    </Link>
                  </>
                }
              />
              <PanelBody>
                {groups.length === 0 ? (
                  <p className={styles.groupEmpty}>还没有分组。新建一个，把录音按场景归档。</p>
                ) : (
                  <div className={styles.groupList}>
                    {groups.map(group => (
                      <Link
                        key={group.id}
                        to={`/?group=${group.id}`}
                        className={mergeClasses(
                          styles.groupLink,
                          groupId === group.id && styles.groupLinkActive,
                        )}
                      >
                        <span className={styles.groupDot} style={{ backgroundColor: group.color }} />
                        <span>{group.name}</span>
                        <span className={styles.groupCount}>{group.recordingCount}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </PanelBody>
            </Panel>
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
    </Page>
  )
}
