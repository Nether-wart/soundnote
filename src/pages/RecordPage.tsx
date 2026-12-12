import {
  Badge,
  Button,
  Checkbox,
  Field,
  Input,
  Select,
  Text,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components'
import {
  AddRegular,
  ArrowCounterclockwiseRegular,
  ArrowRightRegular,
  ArrowUploadRegular,
  DeleteRegular,
  FolderAddRegular,
  FolderRegular,
  MicRegular,
  MusicNote2Regular,
  PauseRegular,
  PlayRegular,
  RecordRegular,
  SoundSourceRegular,
  StopRegular,
} from '@fluentui/react-icons'
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { GroupModal } from '../components/GroupModal'
import {
  EmptyState,
  ErrorBar,
  GroupPicker,
  HintBox,
  Page,
  PageHeader,
  Panel,
  PanelBody,
  Spinner,
} from '../components/ui'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import {
  dateKey,
  formatClock,
  formatDateShort,
  formatDateTime,
  formatTimeOfDay,
  fromDateTimeLocal,
  toDateTimeLocal,
} from '../lib/format'
import type { RecordingDetail } from '../types'

type Phase = 'idle' | 'recording' | 'paused' | 'review'

interface Draft {
  blob: Blob
  url: string
  fileName: string
  mimeType: string
  durationMs: number
  recordedAt: string
  source: 'record' | 'upload'
}

const MAX_UPLOAD_BYTES = 512 * 1024 * 1024

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
  return candidates.find(type => MediaRecorder.isTypeSupported(type)) || ''
}

function extensionForMime(mime: string) {
  if (mime.includes('mp4')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  if (mime.includes('wav')) return 'wav'
  return 'webm'
}

function defaultTitle(iso: string) {
  return `录音 · ${formatDateShort(dateKey(new Date(iso)))} ${formatTimeOfDay(iso)}`
}

async function readAudioDuration(url: string): Promise<number> {
  return new Promise(resolve => {
    const audio = document.createElement('audio')
    let settled = false
    const finish = (value: number) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      audio.src = ''
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(0), 6000)
    audio.preload = 'metadata'
    audio.onloadedmetadata = () =>
      finish(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0)
    audio.onerror = () => finish(0)
    audio.src = url
  })
}

const useStyles = makeStyles({
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.35fr) minmax(300px, 1fr)',
    columnGap: '20px',
    rowGap: '20px',
    alignItems: 'stretch',
    '@media (max-width: 1000px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  recorder: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '18px',
    alignItems: 'center',
    textAlign: 'center',
    paddingTop: '22px',
    paddingBottom: '22px',
  },
  recorderTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    columnGap: '12px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  statusPill: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '7px',
    paddingTop: '4px',
    paddingBottom: '4px',
    paddingLeft: '10px',
    paddingRight: '12px',
    fontSize: '12px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: tokens.borderRadiusCircular,
  },
  statusDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    backgroundColor: tokens.colorNeutralForeground4,
  },
  statusDotLive: {
    backgroundColor: tokens.colorPaletteRedForeground1,
    animationName: 'soundnote-pulse',
    animationDuration: '1.4s',
    animationIterationCount: 'infinite',
  },
  statusDotPaused: {
    backgroundColor: tokens.colorPaletteMarigoldForeground1,
  },
  hint: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground4,
  },
  visual: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: '10px',
    paddingTop: '6px',
    paddingBottom: '6px',
  },
  orb: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '128px',
    height: '128px',
    fontSize: '44px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    border: `1px solid ${tokens.colorBrandStroke2}`,
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: `0 0 0 12px ${tokens.colorNeutralBackground3}`,
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: '0.3s',
  },
  orbLive: {
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
    boxShadow: `0 0 0 12px ${tokens.colorBrandBackground2}`,
  },
  orbPaused: {
    backgroundColor: tokens.colorNeutralBackground5,
    color: tokens.colorNeutralForeground2,
  },
  wave: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: '3px',
    width: '100%',
    maxWidth: '420px',
    height: '54px',
    overflow: 'hidden',
  },
  waveBar: {
    display: 'block',
    flex: '1 1 0',
    maxWidth: '3px',
    backgroundColor: tokens.colorNeutralStroke1,
    borderRadius: '999px',
    transitionProperty: 'background-color',
    transitionDuration: '0.2s',
  },
  waveBarActive: {
    backgroundColor: tokens.colorBrandBackground,
    animationName: 'soundnote-wave',
    animationDuration: '0.9s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  timer: {
    fontSize: '42px',
    lineHeight: '48px',
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '0.01em',
    color: tokens.colorNeutralForeground1,
  },
  subtitle: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  buttons: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: '10px',
    rowGap: '10px',
    flexWrap: 'wrap',
  },
  recordButton: {
    backgroundColor: tokens.colorStatusDangerBackground3,
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': {
      backgroundColor: tokens.colorStatusDangerBackground3Hover,
      color: tokens.colorNeutralForegroundOnBrand,
    },
    ':hover:active': {
      backgroundColor: tokens.colorStatusDangerBackground3Pressed,
      color: tokens.colorNeutralForegroundOnBrand,
    },
  },
  tips: {
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
    maxWidth: '36ch',
  },
  uploadPanel: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '14px',
  },
  dropZone: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    rowGap: '8px',
    paddingTop: '32px',
    paddingBottom: '32px',
    paddingLeft: '16px',
    paddingRight: '16px',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1.5px dashed ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusXLarge,
    cursor: 'pointer',
    transitionProperty: 'border-color, background-color',
    transitionDuration: '0.14s',
    ':hover': {
      border: `1.5px dashed ${tokens.colorBrandStroke1}`,
      backgroundColor: tokens.colorBrandBackground2,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '2px',
    },
  },
  dropZoneActive: {
    border: `1.5px dashed ${tokens.colorBrandStroke1}`,
    backgroundColor: tokens.colorBrandBackground2,
  },
  dropIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '52px',
    height: '52px',
    marginBottom: '4px',
    fontSize: '24px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusCircular,
  },
  dropTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  dropText: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  dropFormats: {
    marginTop: '4px',
    fontSize: '10px',
    letterSpacing: '0.08em',
    color: tokens.colorNeutralForeground4,
  },
  featureList: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '10px',
  },
  feature: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '10px',
    padding: '10px 12px',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
  },
  featureIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '28px',
    height: '28px',
    fontSize: '15px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
  },
  featureTitle: {
    display: 'block',
    fontSize: '12.5px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  featureText: {
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  review: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.5fr) minmax(300px, 1fr)',
    columnGap: '20px',
    rowGap: '20px',
    alignItems: 'start',
    '@media (max-width: 1000px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  reviewHead: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: '16px',
    rowGap: '12px',
    flexWrap: 'wrap',
    paddingBottom: '14px',
  },
  reviewTitle: {
    margin: '4px 0 0',
    fontSize: '20px',
    lineHeight: '26px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  reviewMeta: {
    margin: '4px 0 0',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  audioBox: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    padding: '12px',
    marginBottom: '16px',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
  },
  audioIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '42px',
    height: '42px',
    fontSize: '20px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
  },
  audio: {
    width: '100%',
    minWidth: 0,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
  },
  formRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '12px',
    rowGap: '12px',
    '@media (max-width: 560px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  readonlyValue: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '32px',
    paddingLeft: '10px',
    paddingRight: '10px',
    fontSize: tokens.fontSizeBase300,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  groupFooter: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    rowGap: '8px',
    marginTop: '10px',
    flexWrap: 'wrap',
  },
  savePanel: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '14px',
  },
  saveHead: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '4px',
  },
  saveTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  saveText: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground3,
  },
  caps: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '8px',
    rowGap: '8px',
  },
  saveFoot: {
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
  },
})

export function RecordPage() {
  const styles = useStyles()
  const { session } = useSession()
  const { connectors, groups, refreshGroups } = useLibrary()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [phase, setPhase] = useState<Phase>('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [title, setTitle] = useState('')
  const [recordedAtInput, setRecordedAtInput] = useState('')
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [connectorId, setConnectorId] = useState('')
  const [autoTranscribe, setAutoTranscribe] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [groupModal, setGroupModal] = useState(false)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const startedAtRef = useRef(0)
  const recordingStartedAtRef = useRef(0)
  const accumulatedRef = useRef(0)
  const finalDurationRef = useRef(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const enabledConnectors = connectors.filter(connector => connector.enabled)
  const activeConnector = enabledConnectors.find(connector => connector.id === connectorId)

  useEffect(() => {
    if (connectorId || enabledConnectors.length === 0) return
    setConnectorId(enabledConnectors[0].id)
  }, [connectorId, enabledConnectors])

  useEffect(() => {
    if (!draft) return
    return () => URL.revokeObjectURL(draft.url)
  }, [draft])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null
        recorder.stop()
      }
      streamRef.current?.getTracks().forEach(track => track.stop())
    }
  }, [])

  if (!session?.canWrite) {
    return (
      <Page>
        <EmptyState
          icon={<MicRegular />}
          title="录制功能需要写权限"
          description="登录后即可录制、上传并转写声音。"
          action={
            <Link to="/login">
              <Button appearance="primary">去登录</Button>
            </Link>
          }
        />
      </Page>
    )
  }

  const startTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    startedAtRef.current = Date.now()
    timerRef.current = window.setInterval(() => {
      setElapsedMs(accumulatedRef.current + Date.now() - startedAtRef.current)
    }, 100)
  }

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
  }

  const startRecording = async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('当前浏览器不支持录音，请改用上传音频文件。')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      streamRef.current = stream
      const mimeType = pickMimeType()
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      recorderRef.current = recorder
      chunksRef.current = []
      accumulatedRef.current = 0
      finalDurationRef.current = 0
      recordingStartedAtRef.current = Date.now()
      setElapsedMs(0)
      setDraft(null)
      setSelectedGroups([])

      recorder.ondataavailable = event => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        setError('录音过程中发生错误，请重试。')
        stopTracks()
        setPhase('idle')
      }
      recorder.onstop = () => {
        const duration = finalDurationRef.current
        const type = recorder.mimeType || mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type })
        if (!blob.size) {
          setError('没有录到声音，请检查麦克风权限。')
          setPhase('idle')
          stopTracks()
          return
        }
        const recordedAt = new Date(recordingStartedAtRef.current || Date.now()).toISOString()
        const url = URL.createObjectURL(blob)
        setDraft({
          blob,
          url,
          fileName: `recording-${Date.now()}.${extensionForMime(type)}`,
          mimeType: type,
          durationMs: duration,
          recordedAt,
          source: 'record',
        })
        setTitle(defaultTitle(recordedAt))
        setRecordedAtInput(toDateTimeLocal(recordedAt))
        setElapsedMs(duration)
        setPhase('review')
        stopTracks()
      }

      recorder.start(250)
      setPhase('recording')
      startTimer()
    } catch (err) {
      const message = err instanceof Error ? err.message : '无法打开麦克风'
      setError(
        message.includes('Permission') || message.includes('denied')
          ? '麦克风权限被拒绝，请在浏览器地址栏允许麦克风访问。'
          : `无法开始录音：${message}`,
      )
      stopTracks()
      setPhase('idle')
    }
  }

  const pauseRecording = () => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'recording') return
    accumulatedRef.current += Date.now() - startedAtRef.current
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    setElapsedMs(accumulatedRef.current)
    recorder.pause()
    setPhase('paused')
  }

  const resumeRecording = () => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state !== 'paused') return
    recorder.resume()
    setPhase('recording')
    startTimer()
  }

  const stopRecording = () => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state === 'inactive') return
    const total = accumulatedRef.current + (phase === 'recording' ? Date.now() - startedAtRef.current : 0)
    finalDurationRef.current = total
    setElapsedMs(total)
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    recorder.stop()
  }

  const cancelRecording = () => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      finalDurationRef.current = 0
      recorder.onstop = null
      recorder.stop()
    }
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    stopTracks()
    chunksRef.current = []
    accumulatedRef.current = 0
    recordingStartedAtRef.current = 0
    setElapsedMs(0)
    setPhase('idle')
  }

  const resetDraft = () => {
    setDraft(null)
    setTitle('')
    setRecordedAtInput('')
    setSelectedGroups([])
    setError(null)
    setPhase('idle')
    setElapsedMs(0)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const loadFile = async (file: File) => {
    setError(null)
    if (!file.type.startsWith('audio/') && !/\.(webm|ogg|mp3|m4a|wav|flac|aac|mp4|opus)$/i.test(file.name)) {
      setError('请选择音频文件。')
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('文件超过 512 MB 限制。')
      return
    }
    const url = URL.createObjectURL(file)
    const duration = await readAudioDuration(url)
    const recordedAt = new Date(file.lastModified || Date.now()).toISOString()
    setDraft({
      blob: file,
      url,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      durationMs: duration,
      recordedAt,
      source: 'upload',
    })
    setTitle(file.name.replace(/\.[^.]+$/, '') || defaultTitle(recordedAt))
    setRecordedAtInput(toDateTimeLocal(recordedAt))
    setSelectedGroups([])
    setPhase('review')
  }

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) void loadFile(file)
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) void loadFile(file)
  }

  const toggleGroup = (groupId: string) => {
    setSelectedGroups(current =>
      current.includes(groupId) ? current.filter(id => id !== groupId) : [...current, groupId],
    )
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft) return
    if (!title.trim()) {
      setError('请给这段录音起一个标题。')
      return
    }
    const recordedAt = fromDateTimeLocal(recordedAtInput)
    const form = new FormData()
    form.append('file', draft.blob, draft.fileName)
    form.append('title', title.trim())
    form.append('recordedAt', recordedAt)
    form.append('recordedDate', dateKey(new Date(recordedAt)))
    form.append('durationMs', String(draft.durationMs))
    form.append('groupIds', JSON.stringify(selectedGroups))

    setSaving(true)
    setError(null)
    try {
      const recording = await api.upload<RecordingDetail>('/api/recordings', form)
      if (autoTranscribe && connectorId) {
        try {
          await api.post(`/api/recordings/${recording.id}/transcribe`, { connectorId })
          toast('录音已保存，正在转写')
        } catch (transcriptionError) {
          toast(
            transcriptionError instanceof Error ? transcriptionError.message : '录音已保存，但转写启动失败',
            'error',
          )
        }
      } else {
        toast('录音已保存')
      }
      await refreshGroups()
      navigate(`/recordings/${recording.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const statusText = phase === 'recording' ? '正在录音' : phase === 'paused' ? '已暂停' : '准备就绪'

  return (
    <Page>
      <PageHeader
        eyebrow="CAPTURE"
        title="录制新声音"
        description="直接录下此刻，或上传一段已有的音频。保存后可立即转写。"
      />

      {error && <ErrorBar message={error} />}

      {!draft ? (
        <div className={styles.layout}>
          <Panel>
            <PanelBody className={styles.recorder}>
              <div className={styles.recorderTop}>
                <span className={styles.statusPill}>
                  <i
                    className={mergeClasses(
                      styles.statusDot,
                      phase === 'recording' && styles.statusDotLive,
                      phase === 'paused' && styles.statusDotPaused,
                    )}
                  />
                  {statusText}
                </span>
                <span className={styles.hint}>
                  <RecordRegular /> 麦克风音频只保存在你的服务器
                </span>
              </div>

              <div className={styles.visual}>
                <div
                  className={mergeClasses(
                    styles.orb,
                    phase === 'recording' && styles.orbLive,
                    phase === 'paused' && styles.orbPaused,
                  )}
                >
                  {phase === 'idle' ? <MicRegular /> : <SoundSourceRegular />}
                </div>
                <div className={styles.wave} aria-hidden="true">
                  {Array.from({ length: 56 }, (_, index) => (
                    <i
                      key={index}
                      className={mergeClasses(styles.waveBar, phase === 'recording' && styles.waveBarActive)}
                      style={{
                        height: `${14 + Math.abs(Math.sin(index * 0.58)) * 74}%`,
                        animationDelay: `${(index % 14) * 60}ms`,
                      }}
                    />
                  ))}
                </div>
                <strong className={styles.timer}>{formatClock(elapsedMs)}</strong>
                <span className={styles.subtitle}>
                  {phase === 'idle' && '按下开始，浏览器会请求麦克风权限'}
                  {phase === 'recording' && '再次按下暂停，或停止后保存'}
                  {phase === 'paused' && '录音已暂停，继续或停止'}
                </span>
              </div>

              <div className={styles.buttons}>
                {phase === 'idle' && (
                  <Button
                    appearance="primary"
                    size="large"
                    className={styles.recordButton}
                    icon={<MicRegular />}
                    onClick={() => void startRecording()}
                  >
                    开始录音
                  </Button>
                )}
                {phase === 'recording' && (
                  <>
                    <Button
                      appearance="secondary"
                      size="large"
                      icon={<PauseRegular />}
                      onClick={pauseRecording}
                    >
                      暂停
                    </Button>
                    <Button
                      appearance="primary"
                      size="large"
                      className={styles.recordButton}
                      icon={<StopRegular />}
                      onClick={stopRecording}
                    >
                      停止并保存
                    </Button>
                  </>
                )}
                {phase === 'paused' && (
                  <>
                    <Button
                      appearance="secondary"
                      size="large"
                      icon={<PlayRegular />}
                      onClick={resumeRecording}
                    >
                      继续录音
                    </Button>
                    <Button
                      appearance="primary"
                      size="large"
                      className={styles.recordButton}
                      icon={<StopRegular />}
                      onClick={stopRecording}
                    >
                      停止并保存
                    </Button>
                  </>
                )}
                {phase !== 'idle' && (
                  <Button
                    appearance="secondary"
                    size="large"
                    icon={<DeleteRegular />}
                    onClick={cancelRecording}
                  >
                    放弃
                  </Button>
                )}
              </div>

              <span className={styles.tips}>提示：安静环境下距离麦克风 20–30 厘米，转写会更准确。</span>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelBody className={styles.uploadPanel}>
              <div
                className={mergeClasses(styles.dropZone, dragging && styles.dropZoneActive)}
                onDragOver={event => {
                  event.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
                }}
              >
                <span className={styles.dropIcon}>
                  <ArrowUploadRegular />
                </span>
                <h3 className={styles.dropTitle}>上传音频文件</h3>
                <p className={styles.dropText}>拖放文件到这里，或点击选择</p>
                <span className={styles.dropFormats}>WEBM · OGG · MP3 · M4A · WAV · FLAC · MP4</span>
                <span className={styles.dropFormats}>最大 512 MB</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.webm,.ogg,.mp3,.m4a,.wav,.flac,.mp4"
                hidden
                onChange={onFileChange}
              />

              <div className={styles.featureList}>
                <div className={styles.feature}>
                  <span className={styles.featureIcon}>
                    <MusicNote2Regular />
                  </span>
                  <div>
                    <span className={styles.featureTitle}>保留原始音质</span>
                    <p className={styles.featureText}>上传的文件会原样保存，不会重新编码。</p>
                  </div>
                </div>
                <div className={styles.feature}>
                  <span className={styles.featureIcon}>
                    <SoundSourceRegular />
                  </span>
                  <div>
                    <span className={styles.featureTitle}>可自动转写</span>
                    <p className={styles.featureText}>保存时选择一个连接器，立即开始识别。</p>
                  </div>
                </div>
                <div className={styles.feature}>
                  <span className={styles.featureIcon}>
                    <FolderAddRegular />
                  </span>
                  <div>
                    <span className={styles.featureTitle}>随手分组</span>
                    <p className={styles.featureText}>保存前勾选分组，之后也能随时调整。</p>
                  </div>
                </div>
              </div>
            </PanelBody>
          </Panel>
        </div>
      ) : (
        <form className={styles.review} onSubmit={save}>
          <Panel>
            <PanelBody>
              <div className={styles.reviewHead}>
                <div>
                  <Text
                    size={100}
                    weight="semibold"
                    style={{ letterSpacing: '0.16em', color: tokens.colorBrandForeground1 }}
                  >
                    {draft.source === 'record' ? 'JUST RECORDED' : 'UPLOADED AUDIO'}
                  </Text>
                  <h2 className={styles.reviewTitle}>
                    {draft.source === 'record' ? '听一遍，然后保存' : '确认音频信息'}
                  </h2>
                  <p className={styles.reviewMeta}>
                    {formatDateTime(draft.recordedAt)} · {formatClock(draft.durationMs)} · {draft.fileName}
                  </p>
                </div>
                <Button
                  type="button"
                  appearance="secondary"
                  size="small"
                  icon={<ArrowCounterclockwiseRegular />}
                  onClick={resetDraft}
                >
                  重来
                </Button>
              </div>

              <div className={styles.audioBox}>
                <span className={styles.audioIcon}>
                  <SoundSourceRegular />
                </span>
                <audio className={styles.audio} controls src={draft.url} preload="metadata" />
              </div>

              <div className={styles.form}>
                <Field label="标题" required>
                  <Input
                    value={title}
                    onChange={event => setTitle(event.target.value)}
                    placeholder="给这段声音一个名字"
                    maxLength={200}
                    required
                  />
                </Field>
                <div className={styles.formRow}>
                  <Field label="录音时间" required>
                    <Input
                      type="datetime-local"
                      value={recordedAtInput}
                      onChange={event => setRecordedAtInput(event.target.value)}
                      required
                    />
                  </Field>
                  <Field label="时长">
                    <div className={styles.readonlyValue}>{formatClock(draft.durationMs)}</div>
                  </Field>
                </div>

                <Field label="归入分组（可多选）">
                  <GroupPicker groups={groups} selected={selectedGroups} onToggle={toggleGroup} />
                </Field>
                <div className={styles.groupFooter}>
                  <Button
                    type="button"
                    appearance="transparent"
                    size="small"
                    icon={<AddRegular />}
                    onClick={() => setGroupModal(true)}
                  >
                    新建分组
                  </Button>
                </div>
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelBody className={styles.savePanel}>
              <div className={styles.saveHead}>
                <Text
                  size={100}
                  weight="semibold"
                  style={{ letterSpacing: '0.16em', color: tokens.colorBrandForeground1 }}
                >
                  TRANSCRIBE
                </Text>
                <h3 className={styles.saveTitle}>保存并转写</h3>
                <p className={styles.saveText}>
                  转写由你配置的 HTTP 连接器完成，声笺后端不会自行识别音频。
                </p>
              </div>

              {enabledConnectors.length ? (
                <>
                  <Field label="选择连接器">
                    <Select value={connectorId} onChange={event => setConnectorId(event.target.value)}>
                      {enabledConnectors.map(connector => (
                        <option key={connector.id} value={connector.id}>
                          {connector.name}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  {activeConnector && (
                    <div className={styles.caps}>
                      <Badge
                        appearance="tint"
                        color={activeConnector.streaming ? 'success' : 'subtle'}
                        icon={<SoundSourceRegular />}
                      >
                        {activeConnector.streaming ? '流式输出' : '整段输出'}
                      </Badge>
                      <Badge appearance="tint" color="informative">
                        最大并发 {activeConnector.maxConcurrency}
                      </Badge>
                      <Badge appearance="tint" color="informative">
                        推荐 {activeConnector.recommendedConcurrency}
                      </Badge>
                    </div>
                  )}

                  <Checkbox
                    checked={autoTranscribe}
                    onChange={(_event, data) => setAutoTranscribe(Boolean(data.checked))}
                    label={
                      <span>
                        <span style={{ display: 'block', fontWeight: tokens.fontWeightSemibold }}>
                          保存后立即转写
                        </span>
                        <span style={{ display: 'block', fontSize: 11, color: tokens.colorNeutralForeground3 }}>
                          也可以稍后在录音详情页手动开始。
                        </span>
                      </span>
                    }
                  />

                  <Button
                    type="submit"
                    appearance="primary"
                    size="large"
                    style={{ width: '100%' }}
                    disabled={saving}
                    icon={saving ? <Spinner size={18} /> : <ArrowRightRegular />}
                  >
                    {saving ? '正在保存…' : '保存录音'}
                  </Button>
                </>
              ) : (
                <>
                  <HintBox>
                    还没有可用的连接器。
                    <Link to="/connectors">去添加一个</Link>
                  </HintBox>
                  <Button
                    type="submit"
                    appearance="primary"
                    size="large"
                    style={{ width: '100%' }}
                    disabled={saving}
                    icon={saving ? <Spinner size={18} /> : <ArrowRightRegular />}
                  >
                    {saving ? '正在保存…' : '只保存录音'}
                  </Button>
                </>
              )}

              <p className={styles.saveFoot}>音频将保存在服务器本地，不会上传到第三方。</p>
            </PanelBody>
          </Panel>
        </form>
      )}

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
