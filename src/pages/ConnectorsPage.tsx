import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleDot,
  Copy,
  ExternalLink,
  FileJson,
  Gauge,
  Layers,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Server,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Waves,
  Zap,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { EmptyState, Spinner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { ReadOnlyNotice } from '../components/Text'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import type { Connector, ConnectorInput, DiscoverResult } from '../types'

const EMPTY_FORM: ConnectorInput = {
  name: '',
  url: 'http://127.0.0.1:9100/transcribe',
  authType: 'none',
  authHeader: 'X-API-Key',
  authToken: '',
  streaming: false,
  maxConcurrency: 1,
  recommendedConcurrency: 1,
  language: '',
  enabled: true,
}

export function ConnectorsPage() {
  const { session } = useSession()
  const { connectors, refreshConnectors } = useLibrary()
  const { toast } = useToast()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Connector | null>(null)
  const [deleting, setDeleting] = useState<Connector | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [docsOpen, setDocsOpen] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const toggleEnabled = async (connector: Connector) => {
    setBusyId(connector.id)
    try {
      await api.patch(`/api/connectors/${connector.id}`, { enabled: !connector.enabled })
      await refreshConnectors()
      toast(connector.enabled ? '连接器已停用' : '连接器已启用')
    } catch (error) {
      toast(error instanceof Error ? error.message : '操作失败', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await api.delete(`/api/connectors/${deleting.id}`)
      await refreshConnectors()
      setDeleting(null)
      toast('连接器已删除', 'info')
    } catch (error) {
      toast(error instanceof Error ? error.message : '删除失败', 'error')
    }
  }

  return (
    <div className="page connectors-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <Sparkles size={14} />
            CONNECTORS
          </span>
          <h1>语音识别连接器</h1>
          <p>声笺不内置语音识别。把录音发送给你配置的 HTTP 服务，由它返回带时间戳的转写。</p>
        </div>
        {session?.canWrite && (
          <button className="button button--primary button--large" onClick={openCreate}>
            <Plus size={18} />
            添加连接器
          </button>
        )}
      </header>

      {!session?.canWrite && <ReadOnlyNotice message="公开只读模式下可以查看连接器能力，登录后才能新增或修改。" />}

      {connectors.length === 0 ? (
        <EmptyState
          icon={Server}
          title="还没有连接器"
          description="配置一个兼容的 HTTP 语音识别服务。项目内置了一个模拟连接器，可用于体验完整流程。"
          action={
            session?.canWrite ? (
              <div className="empty-actions">
                <button className="button button--primary" onClick={openCreate}>
                  <Plus size={16} />
                  添加第一个连接器
                </button>
                <code>npm run connector</code>
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className="connector-grid">
          {connectors.map(connector => (
            <article key={connector.id} className={`connector-card ${connector.enabled ? '' : 'connector-card--disabled'}`}>
              <div className="connector-card__top">
                <span className="connector-card__icon">
                  <Server size={20} />
                </span>
                <div className="connector-card__title">
                  <h3>{connector.name}</h3>
                  <span className={`connector-state ${connector.enabled ? 'connector-state--on' : ''}`}>
                    <i />
                    {connector.enabled ? '已启用' : '已停用'}
                  </span>
                </div>
                {session?.canWrite && (
                  <button
                    className={`toggle ${connector.enabled ? 'toggle--on' : ''}`}
                    onClick={() => toggleEnabled(connector)}
                    disabled={busyId === connector.id}
                    aria-label={connector.enabled ? '停用连接器' : '启用连接器'}
                    aria-pressed={connector.enabled}
                  >
                    <span />
                  </button>
                )}
              </div>

              <code className="connector-url" title={connector.url}>
                {connector.url}
              </code>

              <div className="connector-caps">
                <span className={`capability ${connector.streaming ? 'capability--live' : ''}`}>
                  {connector.streaming ? <Waves size={13} /> : <Layers size={13} />}
                  {connector.streaming ? '流式输出' : '整段输出'}
                </span>
                <span className="capability">
                  <Zap size={13} /> 最大并发 {connector.maxConcurrency}
                </span>
                <span className="capability">
                  <Gauge size={13} /> 推荐 {connector.recommendedConcurrency}
                </span>
                {connector.language && (
                  <span className="capability">
                    <Radio size={13} /> {connector.language}
                  </span>
                )}
              </div>

              <div className="connector-card__stats">
                <span>
                  <strong>{connector.activeJobs ?? 0}</strong> 进行中
                </span>
                <span>
                  <strong>{connector.recordingCount ?? 0}</strong> 条录音
                </span>
                <span>
                  <strong>{connector.authType === 'none' ? '无' : connector.authType === 'bearer' ? 'Bearer' : 'Header'}</strong> 认证
                </span>
              </div>

              {session?.canWrite && (
                <div className="connector-card__actions">
                  <button
                    className="button button--ghost button--small"
                    onClick={() => {
                      setEditing(connector)
                      setFormOpen(true)
                    }}
                  >
                    <Pencil size={15} />
                    编辑
                  </button>
                  <button className="button button--ghost button--small button--danger-text" onClick={() => setDeleting(connector)}>
                    <Trash2 size={15} />
                    删除
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <section className="protocol-card">
        <button className="protocol-card__head" onClick={() => setDocsOpen(value => !value)} aria-expanded={docsOpen}>
          <span className="protocol-card__icon">
            <FileJson size={19} />
          </span>
          <div>
            <h3>连接器协议</h3>
            <p>一个 URL 同时承担能力声明与转写请求。支持流式 SSE、NDJSON 或整段 JSON。</p>
          </div>
          <ChevronDown size={19} className={docsOpen ? 'rotate-180' : ''} />
        </button>
        {docsOpen && (
          <div className="protocol-card__body">
            <div className="protocol-step">
              <span className="protocol-step__num">01</span>
              <div>
                <h4>声明能力</h4>
                <p>对同一个 URL 发起 GET，返回并发与流式能力。也可以在表单里手动填写。</p>
                <pre>{`{
  "name": "我的识别服务",
  "max_concurrency": 2,
  "recommended_concurrency": 1,
  "streaming": true,
  "language": "zh"
}`}</pre>
              </div>
            </div>
            <div className="protocol-step">
              <span className="protocol-step__num">02</span>
              <div>
                <h4>提交录音</h4>
                <p>
                  POST <code>multipart/form-data</code>，字段包含 <code>file</code>、<code>stream</code>、
                  <code>duration_ms</code>、<code>recording_id</code> 与可选 <code>language</code>。
                </p>
              </div>
            </div>
            <div className="protocol-step">
              <span className="protocol-step__num">03</span>
              <div>
                <h4>返回时间戳片段</h4>
                <p>整段模式返回 JSON；流式模式使用 SSE，每完成一句推送一个 segment。</p>
                <div className="protocol-columns">
                  <div>
                    <strong>整段 JSON</strong>
                    <pre>{`{
  "language": "zh",
  "duration_ms": 12000,
  "segments": [
    { "start_ms": 0, "end_ms": 2400, "text": "你好。" },
    { "start_ms": 2400, "end_ms": 6100, "text": "这是一段录音。" }
  ]
}`}</pre>
                  </div>
                  <div>
                    <strong>流式 SSE</strong>
                    <pre>{`event: segment
data: {"start_ms":0,"end_ms":2400,"text":"你好。"}

event: done
data: {"duration_ms":12000}`}</pre>
                  </div>
                </div>
                <p className="protocol-note">
                  也兼容 <code>start</code> / <code>end</code> 秒级时间戳。模拟连接器不会真正识别音频，只用于演示流程。
                </p>
              </div>
            </div>
            <div className="protocol-run">
              <code>npm run connector</code>
              <span>启动内置模拟连接器（http://127.0.0.1:9100/transcribe）</span>
              <button
                className="text-button"
                onClick={() => {
                  void navigator.clipboard.writeText('http://127.0.0.1:9100/transcribe')
                  toast('地址已复制')
                }}
              >
                <Copy size={14} />
                复制地址
              </button>
            </div>
          </div>
        )}
      </section>

      {formOpen && (
        <ConnectorFormModal
          connector={editing}
          onClose={() => setFormOpen(false)}
          onSaved={async () => {
            await refreshConnectors()
            setFormOpen(false)
            toast(editing ? '连接器已更新' : '连接器已添加')
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          title="删除连接器？"
          message={`「${deleting.name}」将从列表中移除。已完成的录音与转写文字不会受影响。`}
          confirmLabel="删除连接器"
          danger
          onClose={() => setDeleting(null)}
          onConfirm={remove}
        />
      )}
    </div>
  )
}

function ConnectorFormModal({
  connector,
  onClose,
  onSaved,
}: {
  connector: Connector | null
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { toast } = useToast()
  const [form, setForm] = useState<ConnectorInput>(() =>
    connector
      ? {
          name: connector.name,
          url: connector.url,
          authType: connector.authType,
          authHeader: connector.authHeader || 'X-API-Key',
          authToken: '',
          streaming: connector.streaming,
          maxConcurrency: connector.maxConcurrency,
          recommendedConcurrency: connector.recommendedConcurrency,
          language: connector.language,
          enabled: connector.enabled,
        }
      : { ...EMPTY_FORM },
  )
  const [saving, setSaving] = useState(false)
  const [discovering, setDiscovering] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const patch = <K extends keyof ConnectorInput>(key: K, value: ConnectorInput[K]) => {
    setForm(current => ({ ...current, [key]: value }))
  }

  const discover = async () => {
    if (!form.url.trim()) {
      setError('请先填写连接器 URL')
      return
    }
    setDiscovering(true)
    setError(null)
    try {
      const result = await api.post<DiscoverResult>('/api/connectors/discover', {
        connectorId: connector?.id,
        url: form.url,
        authType: form.authType,
        authHeader: form.authHeader,
        authToken: form.authToken,
      })
      setForm(current => ({
        ...current,
        streaming: result.streaming,
        maxConcurrency: result.maxConcurrency,
        recommendedConcurrency: result.recommendedConcurrency,
        language: result.language || current.language,
        name: current.name || result.name,
      }))
      toast('已读取连接器能力')
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取能力失败')
    } finally {
      setDiscovering(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.name.trim() || !form.url.trim()) return
    setSaving(true)
    setError(null)
    const payload: ConnectorInput = {
      ...form,
      recommendedConcurrency: Math.min(form.recommendedConcurrency, form.maxConcurrency),
    }
    try {
      if (connector) {
        await api.patch(`/api/connectors/${connector.id}`, payload)
      } else {
        await api.post('/api/connectors', payload)
      }
      await onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={connector ? '编辑连接器' : '添加连接器'}
      subtitle="连接器是声笺与语音识别服务之间的唯一桥梁。"
      onClose={onClose}
      size="large"
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" form="connector-form" className="button button--primary" disabled={saving}>
            {saving ? <Spinner size={16} /> : <Check size={16} />}
            {connector ? '保存修改' : '添加连接器'}
          </button>
        </>
      }
    >
      <form id="connector-form" className="stack" onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            <span>名称</span>
            <input
              value={form.name}
              onChange={event => patch('name', event.target.value)}
              placeholder="例如：本地 Whisper"
              maxLength={80}
              required
              autoFocus
            />
          </label>
          <label className="field">
            <span>语言（可选）</span>
            <input
              value={form.language}
              onChange={event => patch('language', event.target.value)}
              placeholder="zh / en / auto"
              maxLength={40}
            />
          </label>
        </div>

        <label className="field">
          <span>连接器 URL</span>
          <div className="input-with-button">
            <input
              value={form.url}
              onChange={event => patch('url', event.target.value)}
              placeholder="https://asr.example.com/transcribe"
              required
            />
            <button type="button" className="button button--ghost" onClick={discover} disabled={discovering}>
              {discovering ? <Spinner size={15} /> : <RefreshCw size={15} />}
              读取能力
            </button>
          </div>
          <small className="field-hint">同时用于 GET 能力声明和 POST 转写请求。支持 http 与 https。</small>
        </label>

        <div className="form-grid">
          <label className="field">
            <span>认证方式</span>
            <select
              value={form.authType}
              onChange={event => patch('authType', event.target.value as ConnectorInput['authType'])}
            >
              <option value="none">无需认证</option>
              <option value="bearer">Bearer Token</option>
              <option value="header">自定义请求头</option>
            </select>
          </label>
          {form.authType === 'header' && (
            <label className="field">
              <span>请求头名称</span>
              <input
                value={form.authHeader}
                onChange={event => patch('authHeader', event.target.value)}
                placeholder="X-API-Key"
              />
            </label>
          )}
          {form.authType !== 'none' && (
            <label className="field">
              <span>{form.authType === 'bearer' ? 'Token' : '请求头值'}</span>
              <input
                type="password"
                value={form.authToken}
                onChange={event => patch('authToken', event.target.value)}
                placeholder={connector?.authTokenSet ? '已保存，留空保持不变' : '输入认证令牌'}
                autoComplete="off"
              />
              {connector?.authTokenSet && (
                <small className="field-hint">
                  <CircleDot size={12} /> 已保存令牌，留空不会覆盖。
                </small>
              )}
            </label>
          )}
        </div>

        <div className="form-section">
          <div className="form-section__head">
            <h4>能力声明</h4>
            <p>这些值决定后端如何调度请求，以及前端如何呈现结果。</p>
          </div>
          <div className="form-grid form-grid--three">
            <label className="field">
              <span>最大并发</span>
              <input
                type="number"
                min={1}
                max={64}
                value={form.maxConcurrency}
                onChange={event => {
                  const value = Math.max(1, Number(event.target.value) || 1)
                  setForm(current => ({
                    ...current,
                    maxConcurrency: value,
                    recommendedConcurrency: Math.min(current.recommendedConcurrency, value),
                  }))
                }}
                required
              />
              <small className="field-hint">硬上限，默认 1</small>
            </label>
            <label className="field">
              <span>推荐并发</span>
              <input
                type="number"
                min={1}
                max={form.maxConcurrency}
                value={form.recommendedConcurrency}
                onChange={event => patch('recommendedConcurrency', Math.min(Number(event.target.value) || 1, form.maxConcurrency))}
                required
              />
              <small className="field-hint">建议调度数量，默认 1</small>
            </label>
            <div className="field">
              <span>输出方式</span>
              <div className="segmented">
                <button
                  type="button"
                  className={!form.streaming ? 'segmented__item segmented__item--active' : 'segmented__item'}
                  onClick={() => patch('streaming', false)}
                >
                  <Layers size={15} />
                  整段
                </button>
                <button
                  type="button"
                  className={form.streaming ? 'segmented__item segmented__item--active' : 'segmented__item'}
                  onClick={() => patch('streaming', true)}
                >
                  <Waves size={15} />
                  流式
                </button>
              </div>
              <small className="field-hint">
                {form.streaming ? '每完成一句就推送，前端实时显示。' : '整个文件完成后一次性返回。'}
              </small>
            </div>
          </div>
        </div>

        <label className="check-row">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={event => patch('enabled', event.target.checked)}
          />
          <span>
            <strong>启用这个连接器</strong>
            <small>停用后不会接受新的转写任务。</small>
          </span>
        </label>

        {error && <div className="form-error">{error}</div>}

        <div className="modal-hint">
          <ExternalLink size={14} />
          协议示例可在页面底部的「连接器协议」中查看。
        </div>
      </form>
    </Modal>
  )
}
