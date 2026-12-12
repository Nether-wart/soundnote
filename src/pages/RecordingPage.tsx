import {
  Badge,
  Button,
  Field,
  Input,
  Select,
  Switch,
  Text,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components'
import {
  ArrowDownloadRegular,
  ArrowLeftRegular,
  ArrowSyncRegular,
  CheckmarkRegular,
  ClockRegular,
  CopyRegular,
  DeleteRegular,
  EditRegular,
  FastForwardRegular,
  FolderRegular,
  GaugeRegular,
  HardDriveRegular,
  LocalLanguageRegular,
  PauseFilled,
  PlayFilled,
  RewindRegular,
  ServerRegular,
  SoundSourceRegular,
  SparkleRegular,
} from '@fluentui/react-icons'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { Modal } from '../components/Modal'
import { StatusBadge } from '../components/StatusBadge'
import {
  EmptyState,
  GroupChip,
  GroupPicker,
  HintBox,
  Page,
  Panel,
  PanelBody,
  ReadOnlyNotice,
  Spinner,
} from '../components/ui'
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

const useStyles = makeStyles({
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
    alignSelf: 'flex-start',
    fontSize: '12px',
    color: tokens.colorNeutralForeground3,
    ':hover': {
      color: tokens.colorBrandForeground1,
    },
  },
  heading: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: '20px',
    rowGap: '14px',
    flexWrap: 'wrap',
    paddingBottom: '4px',
  },
  headingMain: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '8px',
    minWidth: 0,
  },
  title: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '36px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '-0.01em',
    color: tokens.colorNeutralForeground1,
    overflowWrap: 'anywhere',
    '@media (max-width: 720px)': {
      fontSize: '22px',
      lineHeight: '28px',
    },
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    rowGap: '8px',
    flexWrap: 'wrap',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  metaItem: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '5px',
    fontVariantNumeric: 'tabular-nums',
  },
  headingActions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  ghostLink: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
    minHeight: '32px',
    paddingLeft: '12px',
    paddingRight: '12px',
    fontSize: '12px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground3Hover,
    },
  },
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.6fr) minmax(280px, 1fr)',
    columnGap: '20px',
    rowGap: '20px',
    alignItems: 'start',
    '@media (max-width: 1080px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  main: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '20px',
    minWidth: 0,
  },
  aside: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
    minWidth: 0,
  },
  player: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '14px',
    minWidth: 0,
  },
  wave: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '2px',
    height: '76px',
    cursor: 'pointer',
    ...{ outlineOffset: '2px' },
  },
  waveBar: {
    flex: '1 1 0',
    minWidth: '2px',
    maxWidth: '6px',
    backgroundColor: tokens.colorNeutralStroke1,
    borderRadius: '2px',
    transitionProperty: 'background-color, opacity',
    transitionDuration: '0.15s',
  },
  waveBarPlayed: {
    backgroundColor: tokens.colorBrandBackground,
  },
  controls: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: '16px',
    rowGap: '12px',
    flexWrap: 'wrap',
  },
  controlsMain: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
  },
  playButton: {
    minWidth: '46px',
    height: '46px',
    borderRadius: tokens.borderRadiusCircular,
  },
  time: {
    marginLeft: '6px',
    fontSize: '13px',
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground2,
  },
  timeDivider: {
    marginLeft: '4px',
    marginRight: '4px',
    color: tokens.colorNeutralForeground4,
    fontStyle: 'normal',
  },
  controlsSide: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  transcriptHead: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: '16px',
    rowGap: '10px',
    flexWrap: 'wrap',
    paddingBottom: '12px',
  },
  transcriptTitle: {
    margin: '3px 0 0',
    fontSize: '18px',
    lineHeight: '24px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  transcriptMeta: {
    margin: '4px 0 0',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  transcriptActions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  liveBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '7px',
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingLeft: '9px',
    paddingRight: '11px',
    fontSize: '11px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusCircular,
  },
  liveBadgeOffline: {
    color: tokens.colorNeutralForeground3,
    backgroundColor: tokens.colorNeutralBackground4,
  },
  liveDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: tokens.colorBrandBackground,
    animationName: 'soundnote-pulse',
    animationDuration: '1.4s',
    animationIterationCount: 'infinite',
  },
  liveDotOffline: {
    backgroundColor: tokens.colorNeutralForeground4,
    animationName: 'none',
  },
  transcriptList: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
    maxHeight: '520px',
    overflowY: 'auto',
    paddingRight: '4px',
  },
  line: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '64px minmax(0, 1fr) 22px',
    alignItems: 'baseline',
    columnGap: '10px',
    width: '100%',
    paddingTop: '9px',
    paddingBottom: '9px',
    paddingLeft: '10px',
    paddingRight: '8px',
    fontFamily: tokens.fontFamilyBase,
    textAlign: 'left',
    color: tokens.colorNeutralForeground2,
    backgroundColor: 'transparent',
    border: '1px solid transparent',
    borderLeftWidth: '2px',
    borderLeftColor: 'transparent',
    borderRadius: tokens.borderRadiusMedium,
    cursor: 'pointer',
    ':hover': {
      color: tokens.colorNeutralForeground1,
      backgroundColor: tokens.colorSubtleBackgroundHover,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '-2px',
    },
  },
  lineActive: {
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderLeftColor: tokens.colorBrandBackground,
    ':hover': {
      backgroundColor: tokens.colorBrandBackground2,
    },
  },
  lineTime: {
    fontSize: '11px',
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground4,
  },
  lineTimeActive: {
    color: tokens.colorBrandForeground1,
  },
  lineText: {
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase400,
  },
  playing: {
    display: 'inline-flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    columnGap: '2px',
    height: '14px',
  },
  playingBar: {
    width: '2px',
    height: '100%',
    backgroundColor: tokens.colorBrandBackground,
    borderRadius: '2px',
    animationName: 'soundnote-wave',
    animationDuration: '0.8s',
    animationIterationCount: 'infinite',
    transformOrigin: 'bottom',
  },
  transcriptEmpty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    rowGap: '10px',
    paddingTop: '36px',
    paddingBottom: '36px',
  },
  emptyTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  emptyText: {
    margin: 0,
    maxWidth: '44ch',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  pulsingWave: {
    display: 'inline-flex',
    alignItems: 'flex-end',
    columnGap: '3px',
    height: '40px',
  },
  pulseBar: {
    width: '3px',
    height: '100%',
    backgroundColor: tokens.colorBrandBackground,
    borderRadius: '999px',
    animationName: 'soundnote-wave',
    animationDuration: '1.1s',
    animationIterationCount: 'infinite',
    transformOrigin: 'bottom',
  },
  sideCard: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '12px',
  },
  sideHead: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '10px',
  },
  sideIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '32px',
    height: '32px',
    fontSize: '16px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
  },
  sideIconTeal: {
    color: tokens.colorPaletteGreenForeground1,
    backgroundColor: tokens.colorPaletteGreenBackground1,
  },
  sideIconPlum: {
    color: tokens.colorPalettePurpleForeground2,
    backgroundColor: tokens.colorPalettePurpleBackground2,
  },
  sideTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  sideText: {
    margin: 0,
    fontSize: '11px',
    lineHeight: tokens.lineHeightBase200,
    color: tokens.colorNeutralForeground3,
  },
  caps: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '8px',
    rowGap: '8px',
  },
  note: {
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
  },
  metaList: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '10px',
    margin: 0,
  },
  metaRow: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
  },
  metaLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '5px',
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
  },
  metaValue: {
    margin: 0,
    fontSize: '12.5px',
    color: tokens.colorNeutralForeground2,
    overflowWrap: 'anywhere',
  },
  metaGroups: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '6px',
    rowGap: '6px',
  },
  statusCard: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '9px',
    paddingTop: '10px',
    paddingBottom: '10px',
    paddingLeft: '12px',
    paddingRight: '12px',
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  statusDot: {
    flexShrink: 0,
    width: '8px',
    height: '8px',
    marginTop: '6px',
    borderRadius: '50%',
    backgroundColor: tokens.colorNeutralForeground4,
  },
  statusDotQueued: {
    backgroundColor: tokens.colorPaletteMarigoldForeground1,
  },
  statusDotProcessing: {
    backgroundColor: tokens.colorBrandBackground,
    animationName: 'soundnote-pulse',
    animationDuration: '1.3s',
    animationIterationCount: 'infinite',
  },
  statusDotCompleted: {
    backgroundColor: tokens.colorPaletteGreenForeground1,
  },
  statusDotFailed: {
    backgroundColor: tokens.colorStatusDangerForeground1,
  },
  loading: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
    paddingTop: '20px',
  },
  skeleton: {
    height: '18px',
    backgroundColor: tokens.colorNeutralStroke2,
    borderRadius: '6px',
    opacity: '0.6',
  },
  skeletonPlayer: {
    height: '180px',
  },
  editForm: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
  },
  editHint: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
  },
})

export function RecordingPage() {
  const styles = useStyles()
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
  const segmentRefs = useRef(new Map<number, HTMLButtonElement>())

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
    const preferred =
      recording.connector?.id && enabledConnectors.some(item => item.id === recording.connector?.id)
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
          return {
            ...current,
            segments,
            segmentCount: segments.length,
            status: current.status === 'queued' ? 'processing' : current.status,
          }
        })
      } catch {
        // Ignore malformed events.
      }
    })
    source.addEventListener('segments', event => {
      try {
        const data = JSON.parse((event as MessageEvent).data)
        const segments: TranscriptSegment[] = data.segments
        setRecording(current =>
          current ? { ...current, segments, segmentCount: segments.length } : current,
        )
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

  const recordingId = recording?.id
  const recordingStatus = recording?.status

  useEffect(() => {
    if (!recordingId) return
    if (sseConnected) return
    if (recordingStatus !== 'queued' && recordingStatus !== 'processing') return
    const interval = window.setInterval(() => {
      api
        .get<RecordingDetail>(`/api/recordings/${recordingId}`)
        .then(data => {
          setRecording(data)
          setDurationMs(data.durationMs)
        })
        .catch(() => {})
    }, 6000)
    return () => window.clearInterval(interval)
  }, [recordingId, recordingStatus, sseConnected])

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
    seekTo(audio.currentTime * 1000 + deltaMs, !audio.paused)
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
      setRecording(current =>
        current ? { ...current, status: 'queued', error: null, segments: [], segmentCount: 0 } : current,
      )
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
      <Page>
        <div className={styles.loading}>
          <div className={styles.skeleton} style={{ width: '40%', height: 26 }} />
          <div className={styles.skeleton} style={{ width: '65%' }} />
          <div className={mergeClasses(styles.skeleton, styles.skeletonPlayer)} />
          <div className={styles.skeleton} />
          <div className={styles.skeleton} style={{ width: '80%' }} />
        </div>
      </Page>
    )
  }

  if (error || !recording) {
    return (
      <Page>
        <EmptyState
          icon={<SoundSourceRegular />}
          title="找不到这段录音"
          description={error || '它可能已经被删除。'}
          action={
            <Link to="/">
              <Button appearance="primary">返回声音档案</Button>
            </Link>
          }
        />
      </Page>
    )
  }

  const progress = durationMs > 0 ? Math.min(100, (currentMs / durationMs) * 100) : 0
  const isActive = recording.status === 'queued' || recording.status === 'processing'
  const selectedConnector = enabledConnectors.find(connector => connector.id === connectorId)
  const streaming = Boolean(selectedConnector?.streaming ?? recording.connector?.streaming)

  return (
    <Page>
      <Link to="/" className={styles.backLink}>
        <ArrowLeftRegular />
        声音档案
      </Link>

      <header className={styles.heading}>
        <div className={styles.headingMain}>
          <Text size={100} weight="semibold" style={{ letterSpacing: '0.16em', color: tokens.colorBrandForeground1 }}>
            RECORDING
          </Text>
          <h1 className={styles.title}>{recording.title}</h1>
          <div className={styles.meta}>
            <span className={styles.metaItem}>
              <ClockRegular />
              {formatDateLong(recording.recordedDate)} · {formatDateTime(recording.recordedAt).split(' ').pop()}
            </span>
            <span className={styles.metaItem}>{formatDuration(recording.durationMs)}</span>
            <StatusBadge status={recording.status} />
            {recording.groups.map(group => (
              <GroupChip key={group.id} group={group} small />
            ))}
          </div>
        </div>
        <div className={styles.headingActions}>
          <a className={styles.ghostLink} href={recording.audioUrl} download>
            <ArrowDownloadRegular />
            下载
          </a>
          {session?.canWrite && (
            <>
              <Button
                appearance="secondary"
                size="small"
                icon={<EditRegular />}
                onClick={() => setEditOpen(true)}
              >
                编辑
              </Button>
              <Button
                appearance="secondary"
                size="small"
                icon={<DeleteRegular />}
                onClick={() => setDeleteOpen(true)}
              >
                删除
              </Button>
            </>
          )}
        </div>
      </header>

      {!session?.canWrite && <ReadOnlyNotice />}

      {recording.error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '12px 14px',
            color: tokens.colorStatusDangerForeground1,
            backgroundColor: tokens.colorStatusDangerBackground1,
            borderRadius: tokens.borderRadiusLarge,
            border: `1px solid ${tokens.colorStatusDangerBorder1}`,
          }}
        >
          <div>
            <strong>转写失败</strong>
            <p style={{ margin: '2px 0 0', color: tokens.colorNeutralForeground2 }}>{recording.error}</p>
          </div>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.main}>
          <Panel>
            <PanelBody className={styles.player}>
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

              <div
                className={styles.wave}
                role="slider"
                tabIndex={0}
                aria-label="播放进度"
                aria-valuemin={0}
                aria-valuemax={Math.round(durationMs)}
                aria-valuenow={Math.round(currentMs)}
                onClick={event => {
                  const rect = event.currentTarget.getBoundingClientRect()
                  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
                  seekTo(ratio * durationMs, !audioRef.current?.paused)
                }}
                onKeyDown={event => {
                  const step = event.shiftKey ? 15000 : 5000
                  if (event.key === 'ArrowRight') {
                    event.preventDefault()
                    skip(step)
                  } else if (event.key === 'ArrowLeft') {
                    event.preventDefault()
                    skip(-step)
                  } else if (event.key === ' ') {
                    event.preventDefault()
                    void togglePlay()
                  }
                }}
              >
                {Array.from({ length: 72 }, (_, index) => (
                  <i
                    key={index}
                    className={mergeClasses(
                      styles.waveBar,
                      index / 72 <= progress / 100 && styles.waveBarPlayed,
                    )}
                    style={{ height: `${18 + Math.abs(Math.sin(index * 0.43) * 70)}%` }}
                  />
                ))}
              </div>

              <div className={styles.controls}>
                <div className={styles.controlsMain}>
                  <Button
                    appearance="subtle"
                    aria-label="后退 5 秒"
                    icon={<RewindRegular />}
                    onClick={() => skip(-5000)}
                  />
                  <Button
                    appearance="primary"
                    className={styles.playButton}
                    aria-label={playing ? '暂停' : '播放'}
                    icon={playing ? <PauseFilled /> : <PlayFilled />}
                    onClick={() => void togglePlay()}
                  />
                  <Button
                    appearance="subtle"
                    aria-label="前进 5 秒"
                    icon={<FastForwardRegular />}
                    onClick={() => skip(5000)}
                  />
                  <span className={styles.time}>
                    {formatClock(currentMs)} <i className={styles.timeDivider}>/</i> {formatClock(durationMs)}
                  </span>
                </div>
                <div className={styles.controlsSide}>
                  <Button
                    appearance="secondary"
                    size="small"
                    icon={<GaugeRegular />}
                    onClick={cycleRate}
                    title="播放速度"
                  >
                    {rate}×
                  </Button>
                  <Switch
                    checked={follow}
                    onChange={(_event, data) => setFollow(Boolean(data.checked))}
                    label="跟随"
                  />
                </div>
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelBody>
              <div className={styles.transcriptHead}>
                <div>
                  <Text size={100} weight="semibold" style={{ letterSpacing: '0.16em', color: tokens.colorBrandForeground1 }}>
                    TRANSCRIPT
                  </Text>
                  <h2 className={styles.transcriptTitle}>转写文字</h2>
                  <p className={styles.transcriptMeta}>
                    {recording.segments.length
                      ? `${recording.segments.length} 句 · 点击任意一句跳到录音对应时间`
                      : '转写完成后，文字会按时间排列在这里。'}
                  </p>
                </div>
                <div className={styles.transcriptActions}>
                  {isActive && (
                    <span
                      className={mergeClasses(styles.liveBadge, !sseConnected && styles.liveBadgeOffline)}
                    >
                      <i
                        className={mergeClasses(styles.liveDot, !sseConnected && styles.liveDotOffline)}
                      />
                      {recording.status === 'queued'
                        ? '排队中'
                        : streaming
                          ? '实时转写中'
                          : '整段识别中'}
                    </span>
                  )}
                  {recording.segments.length > 0 && (
                    <Button
                      appearance="secondary"
                      size="small"
                      icon={<CopyRegular />}
                      onClick={() => void copyTranscript()}
                    >
                      复制全文
                    </Button>
                  )}
                </div>
              </div>

              {recording.segments.length > 0 ? (
                <div className={styles.transcriptList}>
                  {recording.segments.map(segment => {
                    const active = activeSegment?.id === segment.id
                    return (
                      <button
                        key={segment.id}
                        type="button"
                        ref={element => {
                          if (element) segmentRefs.current.set(segment.id, element)
                          else segmentRefs.current.delete(segment.id)
                        }}
                        className={mergeClasses(styles.line, active && styles.lineActive)}
                        onClick={() => seekTo(segment.startMs)}
                        title="跳转到这一句"
                      >
                        <span
                          className={mergeClasses(styles.lineTime, active && styles.lineTimeActive)}
                        >
                          {formatClock(segment.startMs)}
                        </span>
                        <span className={styles.lineText}>{segment.text}</span>
                        {active ? (
                          <span className={styles.playing} aria-label="正在播放">
                            <i className={styles.playingBar} style={{ animationDelay: '0ms' }} />
                            <i className={styles.playingBar} style={{ animationDelay: '120ms' }} />
                            <i className={styles.playingBar} style={{ animationDelay: '240ms' }} />
                          </span>
                        ) : (
                          <span />
                        )}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className={styles.transcriptEmpty}>
                  {isActive ? (
                    <>
                      <span className={styles.pulsingWave} aria-hidden="true">
                        {Array.from({ length: 9 }, (_, index) => (
                          <i
                            key={index}
                            className={styles.pulseBar}
                            style={{ animationDelay: `${index * 90}ms` }}
                          />
                        ))}
                      </span>
                      <h3 className={styles.emptyTitle}>
                        {recording.status === 'queued' ? '等待连接器空闲' : '正在识别声音'}
                      </h3>
                      <p className={styles.emptyText}>
                        {streaming
                          ? '连接器会逐句推送结果，第一句完成后就会出现在这里。'
                          : '连接器正在处理整个音频文件，完成后会一次性显示全部文字。'}
                      </p>
                    </>
                  ) : (
                    <EmptyState
                      icon={<SoundSourceRegular />}
                      title="还没有转写文字"
                      description="选择一个连接器开始转写，文字会自动对齐时间戳。"
                    />
                  )}
                </div>
              )}
            </PanelBody>
          </Panel>
        </div>

        <aside className={styles.aside}>
          {session?.canWrite && (
            <Panel>
              <PanelBody className={styles.sideCard}>
                <div className={styles.sideHead}>
                  <span className={styles.sideIcon}>
                    <SparkleRegular />
                  </span>
                  <div>
                    <h3 className={styles.sideTitle}>
                      {recording.status === 'completed' ? '重新转写' : '开始转写'}
                    </h3>
                    <p className={styles.sideText}>语音识别由外部 HTTP 连接器完成。</p>
                  </div>
                </div>

                {enabledConnectors.length ? (
                  <>
                    <Field label="连接器">
                      <Select
                        value={connectorId}
                        onChange={event => setConnectorId(event.target.value)}
                        disabled={isActive}
                      >
                        {enabledConnectors.map(connector => (
                          <option key={connector.id} value={connector.id}>
                            {connector.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {selectedConnector && (
                      <div className={styles.caps}>
                        <Badge
                          appearance="tint"
                          color={selectedConnector.streaming ? 'success' : 'subtle'}
                          icon={<SoundSourceRegular />}
                        >
                          {selectedConnector.streaming ? '流式输出' : '整段输出'}
                        </Badge>
                        <Badge appearance="tint" color="informative">
                          最大并发 {selectedConnector.maxConcurrency}
                        </Badge>
                        <Badge appearance="tint" color="informative">
                          推荐 {selectedConnector.recommendedConcurrency}
                        </Badge>
                      </div>
                    )}
                    <Button
                      appearance="primary"
                      style={{ width: '100%' }}
                      onClick={() => void startTranscription()}
                      disabled={starting || isActive}
                      icon={
                        starting ? (
                          <Spinner size={16} />
                        ) : isActive ? (
                          <ArrowSyncRegular />
                        ) : (
                          <SparkleRegular />
                        )
                      }
                    >
                      {isActive
                        ? recording.status === 'queued'
                          ? '排队中…'
                          : '正在转写…'
                        : recording.status === 'completed'
                          ? '重新转写'
                          : '开始转写'}
                    </Button>
                    {isActive && (
                      <p className={styles.note}>
                        {streaming
                          ? '流式结果会实时出现。'
                          : '非流式结果会在整段完成后出现。'}
                      </p>
                    )}
                  </>
                ) : (
                  <HintBox>
                    还没有可用连接器。
                    <Link to="/connectors">去配置连接器</Link>
                  </HintBox>
                )}
              </PanelBody>
            </Panel>
          )}

          <Panel>
            <PanelBody className={styles.sideCard}>
              <div className={styles.sideHead}>
                <span className={mergeClasses(styles.sideIcon, styles.sideIconTeal)}>
                  <SoundSourceRegular />
                </span>
                <div>
                  <h3 className={styles.sideTitle}>录音信息</h3>
                  <p className={styles.sideText}>保存在服务器本地的原始文件。</p>
                </div>
              </div>
              <dl className={styles.metaList}>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <ClockRegular /> 录制时间
                  </dt>
                  <dd className={styles.metaValue}>{formatDateTime(recording.recordedAt)}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <SoundSourceRegular /> 时长
                  </dt>
                  <dd className={styles.metaValue}>{formatDuration(recording.durationMs)}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <HardDriveRegular /> 文件
                  </dt>
                  <dd className={styles.metaValue}>
                    {formatBytes(recording.sizeBytes)} · {recording.originalName || recording.mimeType}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <LocalLanguageRegular /> 语言
                  </dt>
                  <dd className={styles.metaValue}>{recording.language || '自动 / 未标注'}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <ServerRegular /> 连接器
                  </dt>
                  <dd className={styles.metaValue}>{recording.connector?.name || '尚未使用'}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>
                    <FolderRegular /> 分组
                  </dt>
                  <dd className={styles.metaValue}>
                    {recording.groups.length ? (
                      <span className={styles.metaGroups}>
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
                  <div className={styles.metaRow}>
                    <dt className={styles.metaLabel}>
                      <CheckmarkRegular /> 转写于
                    </dt>
                    <dd className={styles.metaValue}>{formatDateTime(recording.transcribedAt)}</dd>
                  </div>
                )}
              </dl>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelBody className={styles.sideCard}>
              <div className={styles.sideHead}>
                <span className={mergeClasses(styles.sideIcon, styles.sideIconPlum)}>
                  <ArrowSyncRegular />
                </span>
                <div>
                  <h3 className={styles.sideTitle}>状态</h3>
                  <p className={styles.sideText}>{statusLabel(recording.status)}</p>
                </div>
              </div>
              <div className={styles.statusCard}>
                <i
                  className={mergeClasses(
                    styles.statusDot,
                    recording.status === 'queued' && styles.statusDotQueued,
                    recording.status === 'processing' && styles.statusDotProcessing,
                    recording.status === 'completed' && styles.statusDotCompleted,
                    recording.status === 'failed' && styles.statusDotFailed,
                  )}
                />
                <span>
                  {recording.status === 'untranscribed' && '选择连接器即可生成带时间戳的文字。'}
                  {recording.status === 'queued' && '任务已进入连接器队列，将按并发限制执行。'}
                  {recording.status === 'processing' &&
                    (streaming ? '正在逐句接收识别结果。' : '正在等待整段识别结果。')}
                  {recording.status === 'completed' && '转写完成，点击文字即可回听。'}
                  {recording.status === 'failed' && (recording.error || '可以在上方重新发起转写。')}
                </span>
              </div>
            </PanelBody>
          </Panel>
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
    </Page>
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
  const styles = useStyles()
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

  const toggleGroup = (groupId: string) => {
    setSelectedGroups(current =>
      current.includes(groupId) ? current.filter(id => id !== groupId) : [...current, groupId],
    )
  }

  return (
    <Modal
      title="编辑录音信息"
      subtitle="标题、时间和分组都可以随时调整。"
      onClose={onClose}
      footer={
        <>
          <Button appearance="secondary" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button
            type="submit"
            form="edit-recording-form"
            appearance="primary"
            disabled={loading || !title.trim()}
            icon={loading ? <Spinner size={16} /> : <CheckmarkRegular />}
          >
            保存
          </Button>
        </>
      }
    >
      <form id="edit-recording-form" className={styles.editForm} onSubmit={submit}>
        <Field label="标题" required>
          <Input
            value={title}
            onChange={event => setTitle(event.target.value)}
            maxLength={200}
            required
            autoFocus
          />
        </Field>
        <Field label="录制时间" required>
          <Input
            type="datetime-local"
            value={recordedAt}
            onChange={event => setRecordedAt(event.target.value)}
            required
          />
        </Field>
        <Field label="分组">
          <GroupPicker
            groups={groups}
            selected={selectedGroups}
            onToggle={toggleGroup}
            emptyText="还没有分组，可在首页或录制页创建。"
          />
        </Field>
        {error && (
          <Text style={{ color: tokens.colorStatusDangerForeground1 }} size={200}>
            {error}
          </Text>
        )}
        <p className={styles.editHint}>
          <GaugeRegular />
          修改时间后，日历会把它归到新的日期。
        </p>
      </form>
    </Modal>
  )
}
