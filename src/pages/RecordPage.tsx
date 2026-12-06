import {
  ArrowRight,
  AudioLines,
  CircleStop,
  FileAudio,
  FolderPlus,
  Mic,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Waves,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { ReadOnlyNotice } from '../components/Text'
import { GroupModal } from '../components/GroupModal'
import { Spinner } from '../components/Feedback'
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
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0)
    audio.onerror = () => finish(0)
    audio.src = url
  })
}

export function RecordPage() {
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
      streamRef.current?.getTracks().forEach(track => track.stop())
    }
  }, [])

  if (!session?.canWrite) {
    return (
      <div className="page">
        <ReadOnlyNotice />
        <div className="empty-state empty-state--page">
          <span className="empty-state__icon">
            <Mic size={24} />
          </span>
          <h3>录制功能需要写权限</h3>
          <p>登录后即可录制、上传并转写声音。</p>
          <Link to="/login" className="button button--primary">
            去登录
          </Link>
        </div>
      </div>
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
          toast(transcriptionError instanceof Error ? transcriptionError.message : '录音已保存，但转写启动失败', 'error')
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

  return (
    <div className="page record-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <Sparkles size={14} />
            CAPTURE
          </span>
          <h1>录制新声音</h1>
          <p>直接录下此刻，或上传一段已有的音频。保存后可立即转写。</p>
        </div>
      </header>

      {error && <div className="form-error">{error}</div>}

      {!draft ? (
        <div className="record-layout">
          <section className={`recorder-card ${phase !== 'idle' ? 'recorder-card--active' : ''}`}>
            <div className="recorder-card__top">
              <span className={`recording-status recording-status--${phase}`}>
                <i />
                {phase === 'recording' ? '正在录音' : phase === 'paused' ? '已暂停' : '准备就绪'}
              </span>
              <span className="recorder-card__hint">
                <Radio size={14} />
                麦克风音频只保存在你的服务器
              </span>
            </div>

            <div className="recorder-visual">
              <div className={`record-orb record-orb--${phase}`}>
                {phase === 'idle' ? <Mic size={42} /> : <Waves size={42} />}
              </div>
              <div className={`live-wave ${phase === 'recording' ? 'live-wave--active' : ''}`} aria-hidden="true">
                {Array.from({ length: 56 }, (_, index) => (
                  <i
                    key={index}
                    style={{
                      height: `${14 + Math.abs(Math.sin(index * 0.58)) * 74}%`,
                      animationDelay: `${(index % 14) * 60}ms`,
                    }}
                  />
                ))}
              </div>
              <strong className="recorder-timer">{formatClock(elapsedMs)}</strong>
              <span className="recorder-subtitle">
                {phase === 'idle' && '按下开始，浏览器会请求麦克风权限'}
                {phase === 'recording' && '再次按下暂停，或停止后保存'}
                {phase === 'paused' && '录音已暂停，继续或停止'}
              </span>
            </div>

            <div className="recorder-actions">
              {phase === 'idle' && (
                <button className="button button--record button--large" onClick={startRecording}>
                  <Mic size={20} />
                  开始录音
                </button>
              )}
              {phase === 'recording' && (
                <>
                  <button className="button button--ghost button--large" onClick={pauseRecording}>
                    <Pause size={18} />
                    暂停
                  </button>
                  <button className="button button--record button--large" onClick={stopRecording}>
                    <CircleStop size={19} />
                    停止并保存
                  </button>
                </>
              )}
              {phase === 'paused' && (
                <>
                  <button className="button button--ghost button--large" onClick={resumeRecording}>
                    <Play size={18} />
                    继续录音
                  </button>
                  <button className="button button--record button--large" onClick={stopRecording}>
                    <CircleStop size={19} />
                    停止并保存
                  </button>
                </>
              )}
              {phase !== 'idle' && (
                <button className="button button--ghost button--large" onClick={cancelRecording}>
                  <Trash2 size={17} />
                  放弃
                </button>
              )}
            </div>

            <div className="recorder-tips">
              <span>提示：安静环境下距离麦克风 20–30 厘米，转写会更准确。</span>
            </div>
          </section>

          <section className="upload-card">
            <div
              className={`upload-zone ${dragging ? 'upload-zone--dragging' : ''}`}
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
              <span className="upload-zone__icon">
                <Upload size={26} />
              </span>
              <h3>上传音频文件</h3>
              <p>拖放文件到这里，或点击选择</p>
              <span className="upload-zone__formats">WEBM · OGG · MP3 · M4A · WAV · FLAC · MP4</span>
              <span className="upload-zone__limit">最大 512 MB</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.webm,.ogg,.mp3,.m4a,.wav,.flac,.mp4"
              hidden
              onChange={onFileChange}
            />

            <div className="upload-card__side">
              <div className="upload-side-item">
                <span className="upload-side-item__icon">
                  <FileAudio size={17} />
                </span>
                <div>
                  <strong>保留原始音质</strong>
                  <p>上传的文件会原样保存，不会重新编码。</p>
                </div>
              </div>
              <div className="upload-side-item">
                <span className="upload-side-item__icon">
                  <AudioLines size={17} />
                </span>
                <div>
                  <strong>可自动转写</strong>
                  <p>保存时选择一个连接器，立即开始识别。</p>
                </div>
              </div>
              <div className="upload-side-item">
                <span className="upload-side-item__icon">
                  <FolderPlus size={17} />
                </span>
                <div>
                  <strong>随手分组</strong>
                  <p>保存前勾选分组，之后也能随时调整。</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <form className="review-layout" onSubmit={save}>
          <section className="review-card">
            <div className="review-card__head">
              <div>
                <span className="eyebrow">{draft.source === 'record' ? 'JUST RECORDED' : 'UPLOADED AUDIO'}</span>
                <h2>{draft.source === 'record' ? '听一遍，然后保存' : '确认音频信息'}</h2>
                <p>
                  {formatDateTime(draft.recordedAt)} · {formatClock(draft.durationMs)} · {draft.fileName}
                </p>
              </div>
              <button type="button" className="button button--ghost button--small" onClick={resetDraft}>
                <RotateCcw size={15} />
                重来
              </button>
            </div>

            <div className="audio-preview">
              <div className="audio-preview__icon">
                <AudioLines size={24} />
              </div>
              <audio controls src={draft.url} preload="metadata" />
            </div>

            <div className="form-grid">
              <label className="field field--full">
                <span>标题</span>
                <input
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder="给这段声音一个名字"
                  maxLength={200}
                  required
                />
              </label>
              <label className="field">
                <span>录音时间</span>
                <input
                  type="datetime-local"
                  value={recordedAtInput}
                  onChange={event => setRecordedAtInput(event.target.value)}
                  required
                />
              </label>
              <div className="field">
                <span>时长</span>
                <div className="readonly-value">{formatClock(draft.durationMs)}</div>
              </div>
            </div>

            <div className="field">
              <span>归入分组（可多选）</span>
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
                        onClick={() => toggleGroup(group.id)}
                      >
                        <span style={{ background: group.color }} />
                        {group.name}
                        {active && <span className="group-pick__check">✓</span>}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="hint-box">还没有分组。先新建一个，或保存后再归档。</div>
              )}
              <button type="button" className="text-button group-create" onClick={() => setGroupModal(true)}>
                <Plus size={14} />
                新建分组
              </button>
            </div>
          </section>

          <aside className="save-panel">
            <div className="save-panel__head">
              <span className="eyebrow">TRANSCRIBE</span>
              <h3>保存并转写</h3>
              <p>转写由你配置的 HTTP 连接器完成，声笺后端不会自行识别音频。</p>
            </div>

            {enabledConnectors.length ? (
              <>
                <label className="field">
                  <span>选择连接器</span>
                  <select value={connectorId} onChange={event => setConnectorId(event.target.value)}>
                    {enabledConnectors.map(connector => (
                      <option key={connector.id} value={connector.id}>
                        {connector.name}
                      </option>
                    ))}
                  </select>
                </label>

                {activeConnector && (
                  <div className="connector-summary">
                    <span className={`capability ${activeConnector.streaming ? 'capability--live' : ''}`}>
                      {activeConnector.streaming ? '流式输出' : '整段输出'}
                    </span>
                    <span>最大并发 {activeConnector.maxConcurrency}</span>
                    <span>推荐 {activeConnector.recommendedConcurrency}</span>
                  </div>
                )}

                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={autoTranscribe}
                    onChange={event => setAutoTranscribe(event.target.checked)}
                  />
                  <span>
                    <strong>保存后立即转写</strong>
                    <small>也可以稍后在录音详情页手动开始。</small>
                  </span>
                </label>
              </>
            ) : (
              <div className="hint-box">
                还没有可用的连接器。
                <Link to="/connectors">去添加一个</Link>
              </div>
            )}

            <button type="submit" className="button button--primary button--wide button--large" disabled={saving}>
              {saving ? <Spinner size={18} /> : <ArrowRight size={18} />}
              {saving ? '正在保存…' : '保存录音'}
            </button>
            <p className="save-panel__foot">音频将保存在服务器本地，不会上传到第三方。</p>
          </aside>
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
    </div>
  )
}
