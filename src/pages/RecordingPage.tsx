import {
  AlertCircle,
  ArrowLeft,
  AudioLines,
  Check,
  Clock3,
  Copy,
  Download,
  FileAudio,
  Folder,
  Gauge,
  HardDrive,
  Languages,
  Pause,
  Pencil,
  Play,
  Radio,
  RotateCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { EmptyState, Spinner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { GroupChip } from '../components/RecordingCard'
import { StatusBadge } from '../components/StatusBadge'
import { ReadOnlyNotice } from '../components/Text'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import {
  dateKey,
  formatBytes,
  formatClock,
  formatDateLong,
  formatDateTime,
  formatDuration,
  fromDateTimeLocal,
  statusLabel,
  toDateTimeLocal,
} from '../lib/format'
import type { RecordingDetail, TranscriptSegment } from '../types'

export function RecordingPage() {
  const { id } = useParams<{ id: string }>()
  const { session } = useSession()
  const { groups, connectors, refreshGroups } = useLibrary()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialSeek = useMemo(() => {
    const value = Number(searchParams.get('t'))
    return Number.isFinite(value) && value > 0 ? value : 0
  }, [searchParams])

  const [recording, setRecording] = useState<RecordingDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sseConnected, setSseConnected] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [connectorId, setConnectorId] = useState('')
  const [starting, setStarting] = useState(false)

  const audioRef = useRef<HTMLAudioElement>(null)
  const [currentMs, setCurrentMs] = useState(0)
  const [durationMs, setDurationMs] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(1)
  const [follow, setFollow] = useState(true)
  const [initialSeekApplied, setInitialSeekApplied] = useState(false)
  const segmentRefs = useRef(new Map<number, HTMLDivElement>())

  const enabledConnectors = connectors.filter(connector => connector.enabled)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .get<RecordingDetail>(`/api/recordings/${id}`)
      .then(data => {
        if (!cancelled) {
          setRecording(data)
          setDurationMs(data.durationMs)
        }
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
  }, [id])

  useEffect(() => {
    if (!recording) return
    if (connectorId) return
    const preferred = recording.connector?.id && enabledConnectors.some(item => item.id === recording.connector?.id)
      ? recording.connector.id
      : enabledConnectors[0]?.id
    if (preferred) setConnectorId(preferred)
  }, [recording, connectorId, enabledConnectors])

  useEffect(() => {
    if (!id) return
    const source = new EventSource(`/api/recordings/${id}/events`)
    source.onopen = () => setSseConnected(true)
    source.onerror = () => setSseConnected(false)

    source.addEventListener('snapshot', event => {
      try {
        const data = JSON.parse((event as MessageEvent).data)
        setRecording(data.recording)
        setDurationMs(data.recording.durationMs)
      } catch {
        // Ignore malformed events.
      }
    })
    source.addEventListener('segment', event => {
      try {
        const data = JSON.parse((event as MessageEvent).data)
        const segment: TranscriptSegment = data.segment
        setRecording(current => {
          if (!current) return current
          if (current.segments.some(item => item.id === segment.id)) return current
          const segments = [...current.segments, segment].sort((a, b) => a.seq - b.seq)
          return { ...current, segments, segmentCount: segments.length, status: current.status === 'queued' ? 'processing' : current.status }
        })
      } catch {
        // Ignore malformed events.
      }
    })
    source.addEventListener('segments', event => {
      try {
        const data = JSON.parse((event as MessageEvent).data)
        const segments: TranscriptSegment[] = data.segments
        setRecording(current => (current ? { ...current, segments, segmentCount: segments.length } : current))
      } catch {
        // Ignore malformed events.
      }
    })
    source.addEventListener('status', event => {
      try {
        const data = JSON.parse((event as MessageEvent).data)
        const restarted = data.status === 'queued' || data.status === 'processing'
        setRecording(current => {
          if (!current) return current
          return {
            ...current,
            status: data.status,
            error: data.error ?? null,
            // 重新转写期间的实时片段会逐句追加；旧转写仍在服务端保留，
            // 任务失败时服务端会重新推送 segments 把旧文字还回来。
            ...(restarted ? { segments: [], segmentCount: 0 } : {}),
          }
        })
      } catch {
        // Ignore malformed events.
      }
    })
    source.addEventListener('done', event => {
      try {
        const data = JSON.parse((event as MessageEvent).data)
        setRecording(data.recording)
        setDurationMs(data.recording.durationMs)
        setSseConnected(true)
        void refreshGroups()
      } catch {
        // Ignore malformed events.
      }
    })
    source.addEventListener('job-error', event => {
      if ((event as MessageEvent).data) {
        try {
          const data = JSON.parse((event as MessageEvent).data)
          setRecording(current => (current ? { ...current, status: 'failed', error: data.message } : current))
        } catch {
          // Ignore.
        }
      }
    })

    return () => source.close()
  }, [id, refreshGroups])

  useEffect(() => {
    if (!recording || sseConnected) return
    if (recording.status !== 'queued' && recording.status !== 'processing') return
    const interval = window.setInterval(() => {
      api
        .get<RecordingDetail>(`/api/recordings/${recording.id}`)
        .then(data => {
          setRecording(data)
          setDurationMs(data.durationMs)
        })
        .catch(() => {})
    }, 6000)
    return () => window.clearInterval(interval)
  }, [recording, sseConnected])

  useEffect(() => {
    if (!initialSeek || initialSeekApplied) return
    const audio = audioRef.current
    if (!audio || !recording) return
    const apply = () => {
      const durationMsValue =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? Math.round(audio.duration * 1000)
          : durationMs || recording.durationMs || 0
      const maxMs = durationMsValue > 0 ? Math.max(0, durationMsValue - 100) : Math.max(0, initialSeek)
      const targetMs = Math.min(Math.max(0, initialSeek), maxMs)
      audio.currentTime = targetMs / 1000
      setCurrentMs(targetMs)
      setInitialSeekApplied(true)
      setFollow(true)
    }
    if (audio.readyState >= 1) apply()
    else audio.addEventListener('loadedmetadata', apply, { once: true })
    return () => audio.removeEventListener('loadedmetadata', apply)
  }, [initialSeek, initialSeekApplied, recording, durationMs])

  const activeSegment = recording?.segments.find(
    segment => currentMs >= segment.startMs && currentMs < segment.endMs,
  )

  useEffect(() => {
    if (!follow || !activeSegment) return
    const element = segmentRefs.current.get(activeSegment.id)
    element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [activeSegment?.id, follow])

  const togglePlay = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      try {
        await audio.play()
      } catch {
        toast('无法播放音频', 'error')
      }
    } else {
      audio.pause()
    }
  }

  const seekTo = (ms: number, play = true) => {
    const audio = audioRef.current
    if (!audio) return
    const safe = Math.max(0, Math.min(ms, (durationMs || recording?.durationMs || 0) - 10))
    audio.currentTime = safe / 1000
    setCurrentMs(safe)
    if (play) {
      audio.play().catch(() => {})
    }
  }

  const skip = (deltaMs: number) => {
    const audio = audioRef.current
    if (!audio) return
    seekTo((audio.currentTime * 1000) + deltaMs, !audio.paused)
  }

  const cycleRate = () => {
    const options = [1, 1.25, 1.5, 2]
    const next = options[(options.indexOf(rate) + 1) % options.length]
    setRate(next)
    if (audioRef.current) audioRef.current.playbackRate = next
  }

  const copyTranscript = async () => {
    if (!recording?.segments.length) return
    const text = recording.segments.map(segment => `[${formatClock(segment.startMs)}] ${segment.text}`).join('\n')
    try {
      await navigator.clipboard.writeText(`${recording.title}\n\n${text}`)
      toast('转写文字已复制')
    } catch {
      toast('复制失败，请手动选择文字', 'error')
    }
  }

  const startTranscription = async () => {
    if (!recording || !connectorId) {
      toast('请先选择一个连接器', 'error')
      return
    }
    setStarting(true)
    try {
      await api.post(`/api/recordings/${recording.id}/transcribe`, { connectorId })
      setRecording(current => (current ? { ...current, status: 'queued', error: null, segments: [], segmentCount: 0 } : current))
      toast('转写任务已开始')
    } catch (err) {
      toast(err instanceof Error ? err.message : '无法开始转写', 'error')
    } finally {
      setStarting(false)
    }
  }

  const deleteRecording = async () => {
    if (!recording) return
    try {
      await api.delete(`/api/recordings/${recording.id}`)
      toast('录音已删除', 'info')
      await refreshGroups()
      navigate('/')
    } catch (err) {
      toast(err instanceof Error ? err.message : '删除失败', 'error')
    }
  }

  if (loading) {
    return (
      <div className="page detail-loading">
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--player" />
        <div className="skeleton skeleton--text" />
        <div className="skeleton skeleton--text" />
      </div>
    )
  }

  if (error || !recording) {
    return (
      <div className="page">
        <EmptyState
          icon={FileAudio}
          title="找不到这段录音"
          description={error || '它可能已经被删除。'}
          action={
            <Link to="/" className="button button--primary">
              返回声音档案
            </Link>
          }
        />
      </div>
    )
  }

  const progress = durationMs > 0 ? Math.min(100, (currentMs / durationMs) * 100) : 0
  const isActive = recording.status === 'queued' || recording.status === 'processing'
  const selectedConnector = enabledConnectors.find(connector => connector.id === connectorId)
  const streaming = Boolean(selectedConnector?.streaming ?? recording.connector?.streaming)

  return (
    <div className="page detail-page">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} />
        声音档案
      </Link>

      <header className="detail-heading">
        <div className="detail-heading__main">
          <span className="eyebrow">
            <AudioLines size={14} />
            RECORDING
          </span>
          <h1>{recording.title}</h1>
          <div className="detail-meta">
            <span>
              <Clock3 size={14} />
              {formatDateLong(recording.recordedDate)} · {formatDateTime(recording.recordedAt).split(' ').pop()}
            </span>
            <span>{formatDuration(recording.durationMs)}</span>
            <StatusBadge status={recording.status} />
            {recording.groups.map(group => (
              <GroupChip key={group.id} group={group} small />
            ))}
          </div>
        </div>
        <div className="detail-heading__actions">
          <a className="button button--ghost button--small" href={recording.audioUrl} download>
            <Download size={15} />
            下载
          </a>
          {session?.canWrite && (
            <>
              <button className="button button--ghost button--small" onClick={() => setEditOpen(true)}>
                <Pencil size={15} />
                编辑
              </button>
              <button className="button button--ghost button--small button--danger-text" onClick={() => setDeleteOpen(true)}>
                <Trash2 size={15} />
                删除
              </button>
            </>
          )}
        </div>
      </header>

      {!session?.canWrite && <ReadOnlyNotice />}

      {recording.error && (
        <div className="alert alert--error">
          <AlertCircle size={18} />
          <div>
            <strong>转写失败</strong>
            <p>{recording.error}</p>
          </div>
        </div>
      )}

      <div className="detail-layout">
        <div className="detail-main">
          <section className="player-card">
            <audio
              ref={audioRef}
              src={recording.audioUrl}
              preload="metadata"
              onLoadedMetadata={event => {
                const value = event.currentTarget.duration
                if (Number.isFinite(value) && value > 0) setDurationMs(Math.round(value * 1000))
              }}
              onTimeUpdate={event => setCurrentMs(event.currentTarget.currentTime * 1000)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                setPlaying(false)
                setCurrentMs(0)
              }}
            />

            <div className="player-wave" onClick={event => {
              const rect = event.currentTarget.getBoundingClientRect()
              const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
              seekTo(ratio * durationMs, !audioRef.current?.paused)
            }}>
              {Array.from({ length: 72 }, (_, index) => (
                <i
                  key={index}
                  className={index / 72 <= progress / 100 ? 'player-wave__bar player-wave__bar--played' : 'player-wave__bar'}
                  style={{ height: `${18 + Math.abs(Math.sin(index * 0.43) * 70)}%` }}
                />
              ))}
            </div>

            <div className="player-controls">
              <div className="player-controls__main">
                <button className="icon-button" onClick={() => skip(-5000)} aria-label="后退 5 秒">
                  <SkipBack size={18} />
                </button>
                <button className="player-play" onClick={togglePlay} aria-label={playing ? '暂停' : '播放'}>
                  {playing ? <Pause size={21} /> : <Play size={21} fill="currentColor" />}
                </button>
                <button className="icon-button" onClick={() => skip(5000)} aria-label="前进 5 秒">
                  <SkipForward size={18} />
                </button>
                <span className="player-time">
                  {formatClock(currentMs)} <i>/</i> {formatClock(durationMs)}
                </span>
              </div>
              <div className="player-controls__side">
                <button className="rate-button" onClick={cycleRate} title="播放速度">
                  <Gauge size={15} />
                  {rate}×
                </button>
                <label className="follow-toggle">
                  <input type="checkbox" checked={follow} onChange={event => setFollow(event.target.checked)} />
                  <span>跟随</span>
                </label>
              </div>
            </div>
          </section>

          <section className="transcript-card">
            <div className="transcript-card__head">
              <div>
                <span className="eyebrow">TRANSCRIPT</span>
                <h2>转写文字</h2>
                <p>
                  {recording.segments.length
                    ? `${recording.segments.length} 句 · 点击任意一句跳到录音对应时间`
                    : '转写完成后，文字会按时间排列在这里。'}
                </p>
              </div>
              <div className="transcript-card__actions">
                {isActive && (
                  <span className={`live-badge ${sseConnected ? '' : 'live-badge--offline'}`}>
                    <i />
                    {recording.status === 'queued'
                      ? '排队中'
                      : streaming
                        ? '实时转写中'
                        : '整段识别中'}
                  </span>
                )}
                {recording.segments.length > 0 && (
                  <button className="button button--ghost button--small" onClick={copyTranscript}>
                    <Copy size={15} />
                    复制全文
                  </button>
                )}
              </div>
            </div>

            {recording.segments.length > 0 ? (
              <div className="transcript-list">
                {recording.segments.map(segment => {
                  const active = activeSegment?.id === segment.id
                  return (
                    <div
                      key={segment.id}
                      ref={element => {
                        if (element) segmentRefs.current.set(segment.id, element)
                        else segmentRefs.current.delete(segment.id)
                      }}
                      className={`transcript-line ${active ? 'transcript-line--active' : ''}`}
                    >
                      <button
                        type="button"
                        className="transcript-line__time"
                        onClick={() => seekTo(segment.startMs)}
                        title="跳转到这一句"
                      >
                        {formatClock(segment.startMs)}
                      </button>
                      <button
                        type="button"
                        className="transcript-line__text"
                        onClick={() => seekTo(segment.startMs)}
                      >
                        {segment.text}
                      </button>
                      {active && (
                        <span className="transcript-line__playing" aria-label="正在播放">
                          <i />
                          <i />
                          <i />
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="transcript-empty">
                {isActive ? (
                  <>
                    <span className="transcript-empty__pulse">
                      <WavesPulse />
                    </span>
                    <h3>{recording.status === 'queued' ? '等待连接器空闲' : '正在识别声音'}</h3>
                    <p>
                      {streaming
                        ? '连接器会逐句推送结果，第一句完成后就会出现在这里。'
                        : '连接器正在处理整个音频文件，完成后会一次性显示全部文字。'}
                    </p>
                  </>
                ) : (
                  <EmptyState
                    icon={AudioLines}
                    title="还没有转写文字"
                    description="选择一个连接器开始转写，文字会自动对齐时间戳。"
                  />
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="detail-aside">
          {session?.canWrite && (
            <section className="side-card transcribe-card">
              <div className="side-card__head">
                <span className="side-card__icon">
                  <Sparkles size={17} />
                </span>
                <div>
                  <h3>{recording.status === 'completed' ? '重新转写' : '开始转写'}</h3>
                  <p>语音识别由外部 HTTP 连接器完成。</p>
                </div>
              </div>

              {enabledConnectors.length ? (
                <>
                  <label className="field">
                    <span>连接器</span>
                    <select
                      value={connectorId}
                      onChange={event => setConnectorId(event.target.value)}
                      disabled={isActive}
                    >
                      {enabledConnectors.map(connector => (
                        <option key={connector.id} value={connector.id}>
                          {connector.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedConnector && (
                    <div className="connector-summary connector-summary--stack">
                      <span className={`capability ${selectedConnector.streaming ? 'capability--live' : ''}`}>
                        {selectedConnector.streaming ? '流式输出' : '整段输出'}
                      </span>
                      <span>最大并发 {selectedConnector.maxConcurrency} · 推荐 {selectedConnector.recommendedConcurrency}</span>
                    </div>
                  )}
                  <button
                    className="button button--primary button--wide"
                    onClick={startTranscription}
                    disabled={starting || isActive}
                  >
                    {starting ? <Spinner size={16} /> : <Radio size={16} />}
                    {isActive
                      ? recording.status === 'queued'
                        ? '排队中…'
                        : '正在转写…'
                      : recording.status === 'completed'
                        ? '重新转写'
                        : '开始转写'}
                  </button>
                  {isActive && (
                    <p className="side-card__note">
                      {streaming ? '流式结果会实时出现。' : '非流式结果会在整段完成后出现。'}
                    </p>
                  )}
                </>
              ) : (
                <div className="hint-box">
                  还没有可用连接器。
                  <Link to="/connectors">去配置连接器</Link>
                </div>
              )}
            </section>
          )}

          <section className="side-card">
            <div className="side-card__head">
              <span className="side-card__icon side-card__icon--teal">
                <FileAudio size={17} />
              </span>
              <div>
                <h3>录音信息</h3>
                <p>保存在服务器本地的原始文件。</p>
              </div>
            </div>
            <dl className="meta-list">
              <div>
                <dt>
                  <Clock3 size={14} /> 录制时间
                </dt>
                <dd>{formatDateTime(recording.recordedAt)}</dd>
              </div>
              <div>
                <dt>
                  <AudioLines size={14} /> 时长
                </dt>
                <dd>{formatDuration(recording.durationMs)}</dd>
              </div>
              <div>
                <dt>
                  <HardDrive size={14} /> 文件
                </dt>
                <dd>
                  {formatBytes(recording.sizeBytes)} · {recording.originalName || recording.mimeType}
                </dd>
              </div>
              <div>
                <dt>
                  <Languages size={14} /> 语言
                </dt>
                <dd>{recording.language || '自动 / 未标注'}</dd>
              </div>
              <div>
                <dt>
                  <UserRound size={14} /> 连接器
                </dt>
                <dd>{recording.connector?.name || '尚未使用'}</dd>
              </div>
              <div>
                <dt>
                  <Folder size={14} /> 分组
                </dt>
                <dd>
                  {recording.groups.length ? (
                    <span className="meta-groups">
                      {recording.groups.map(group => (
                        <GroupChip key={group.id} group={group} small />
                      ))}
                    </span>
                  ) : (
                    '未分组'
                  )}
                </dd>
              </div>
              {recording.transcribedAt && (
                <div>
                  <dt>
                    <Check size={14} /> 转写于
                  </dt>
                  <dd>{formatDateTime(recording.transcribedAt)}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="side-card side-card--quiet">
            <div className="side-card__head">
              <span className="side-card__icon side-card__icon--plum">
                <RotateCw size={17} />
              </span>
              <div>
                <h3>状态</h3>
                <p>{statusLabel(recording.status)}</p>
              </div>
            </div>
            <div className={`status-line status-line--${recording.status}`}>
              <i />
              <span>
                {recording.status === 'untranscribed' && '选择连接器即可生成带时间戳的文字。'}
                {recording.status === 'queued' && '任务已进入连接器队列，将按并发限制执行。'}
                {recording.status === 'processing' && (streaming ? '正在逐句接收识别结果。' : '正在等待整段识别结果。')}
                {recording.status === 'completed' && '转写完成，点击文字即可回听。'}
                {recording.status === 'failed' && (recording.error || '可以在上方重新发起转写。')}
              </span>
            </div>
          </section>
        </aside>
      </div>

      {editOpen && (
        <EditRecordingModal
          recording={recording}
          groups={groups}
          onClose={() => setEditOpen(false)}
          onSaved={async next => {
            setRecording(next)
            setEditOpen(false)
            await refreshGroups()
            toast('录音信息已更新')
          }}
        />
      )}

      {deleteOpen && (
        <ConfirmModal
          title="删除这段录音？"
          message="录音文件、转写文字和分组关联都会被永久删除，无法恢复。"
          confirmLabel="永久删除"
          danger
          onClose={() => setDeleteOpen(false)}
          onConfirm={deleteRecording}
        />
      )}
    </div>
  )
}

function WavesPulse() {
  return (
    <span className="waves-pulse" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <i key={index} style={{ animationDelay: `${index * 90}ms` }} />
      ))}
    </span>
  )
}

function EditRecordingModal({
  recording,
  groups,
  onClose,
  onSaved,
}: {
  recording: RecordingDetail
  groups: { id: string; name: string; color: string }[]
  onClose: () => void
  onSaved: (recording: RecordingDetail) => Promise<void>
}) {
  const [title, setTitle] = useState(recording.title)
  const [recordedAt, setRecordedAt] = useState(toDateTimeLocal(recording.recordedAt))
  const [selectedGroups, setSelectedGroups] = useState(recording.groups.map(group => group.id))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    setLoading(true)
    setError(null)
    try {
      const iso = fromDateTimeLocal(recordedAt)
      const next = await api.patch<RecordingDetail>(`/api/recordings/${recording.id}`, {
        title: title.trim(),
        recordedAt: iso,
        recordedDate: dateKey(new Date(iso)),
        groupIds: selectedGroups,
      })
      await onSaved(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title="编辑录音信息"
      subtitle="标题、时间和分组都可以随时调整。"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={loading}>
            取消
          </button>
          <button type="submit" form="edit-recording-form" className="button button--primary" disabled={loading || !title.trim()}>
            {loading ? <Spinner size={16} /> : <Check size={16} />}
            保存
          </button>
        </>
      }
    >
      <form id="edit-recording-form" className="stack" onSubmit={submit}>
        <label className="field">
          <span>标题</span>
          <input value={title} onChange={event => setTitle(event.target.value)} maxLength={200} required autoFocus />
        </label>
        <label className="field">
          <span>录制时间</span>
          <input type="datetime-local" value={recordedAt} onChange={event => setRecordedAt(event.target.value)} required />
        </label>
        <div className="field">
          <span>分组</span>
          {groups.length ? (
            <div className="group-picker">
              {groups.map(group => {
                const active = selectedGroups.includes(group.id)
                return (
                  <button
                    key={group.id}
                    type="button"
                    className={`group-pick ${active ? 'group-pick--active' : ''}`}
                    style={{ borderColor: active ? group.color : undefined, color: active ? group.color : undefined }}
                    onClick={() =>
                      setSelectedGroups(current =>
                        current.includes(group.id) ? current.filter(id => id !== group.id) : [...current, group.id],
                      )
                    }
                  >
                    <span style={{ background: group.color }} />
                    {group.name}
                    {active && <span className="group-pick__check">✓</span>}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="hint-box">还没有分组，可在首页或录制页创建。</div>
          )}
        </div>
        {error && <div className="form-error">{error}</div>}
        <p className="modal-hint">
          <Gauge size={14} />
          修改时间后，日历会把它归到新的日期。
        </p>
      </form>
    </Modal>
  )
}
