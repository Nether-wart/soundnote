import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  Badge,
  Button,
  Field,
  Input,
  Select,
  Switch,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
import {
  AddRegular,
  ArrowSyncRegular,
  CopyRegular,
  DeleteRegular,
  EditRegular,
  GaugeRegular,
  ServerRegular,
  SoundSourceRegular,
  SparkleRegular,
} from '@fluentui/react-icons'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { Modal } from '../components/Modal'
import {
  EmptyState,
  ErrorBar,
  HintBox,
  Page,
  PageHeader,
  Panel,
  PanelBody,
  ReadOnlyNotice,
  Spinner,
} from '../components/ui'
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

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 380px))',
    justifyContent: 'start',
    columnGap: '16px',
    rowGap: '16px',
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '12px',
    padding: '16px',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
    transitionProperty: 'border-color, opacity',
    transitionDuration: '0.14s',
    ':hover': {
      border: `1px solid ${tokens.colorNeutralStroke1}`,
    },
  },
  cardDisabled: {
    opacity: '0.7',
  },
  cardTop: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    minWidth: 0,
  },
  cardIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '38px',
    height: '38px',
    fontSize: '19px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusLarge,
  },
  cardTitleBlock: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
    flexGrow: 1,
    minWidth: 0,
  },
  cardTitle: {
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  state: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '5px',
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  stateDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: tokens.colorNeutralForeground4,
  },
  stateDotOn: {
    backgroundColor: tokens.colorPaletteGreenForeground1,
  },
  url: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    paddingTop: '6px',
    paddingBottom: '6px',
    paddingLeft: '9px',
    paddingRight: '9px',
    fontSize: '11px',
    fontFamily: tokens.fontFamilyMonospace,
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  caps: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '6px',
    rowGap: '6px',
  },
  stats: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '18px',
    rowGap: '6px',
    flexWrap: 'wrap',
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  statStrong: {
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
  },
  cardActions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    marginTop: 'auto',
    paddingTop: '4px',
  },
  protocolHead: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '12px',
    minWidth: 0,
  },
  protocolIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '34px',
    height: '34px',
    fontSize: '17px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
  },
  protocolTitle: {
    display: 'block',
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  protocolText: {
    display: 'block',
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  steps: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
  },
  step: {
    display: 'grid',
    gridTemplateColumns: '34px minmax(0, 1fr)',
    columnGap: '12px',
  },
  stepNum: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    fontSize: '11px',
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
  },
  stepTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  stepText: {
    margin: '2px 0 8px',
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground3,
  },
  code: {
    display: 'block',
    margin: 0,
    padding: '10px 12px',
    overflowX: 'auto',
    fontSize: '11px',
    lineHeight: '1.6',
    fontFamily: tokens.fontFamilyMonospace,
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    whiteSpace: 'pre',
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '10px',
    rowGap: '10px',
    '@media (max-width: 680px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  runRow: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    rowGap: '8px',
    flexWrap: 'wrap',
    paddingTop: '4px',
  },
  formStack: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '12px',
    rowGap: '12px',
    '@media (max-width: 620px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  formGridThree: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    columnGap: '12px',
    rowGap: '12px',
    '@media (max-width: 720px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  urlRow: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    flexWrap: 'wrap',
  },
  urlInput: {
    flexGrow: 1,
    minWidth: '180px',
  },
  formSection: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '10px',
    paddingTop: '14px',
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  formSectionTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  formSectionText: {
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  modalHint: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    margin: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground4,
  },
})

export function ConnectorsPage() {
  const styles = useStyles()
  const { session } = useSession()
  const { connectors, refreshConnectors } = useLibrary()
  const { toast } = useToast()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Connector | null>(null)
  const [deleting, setDeleting] = useState<Connector | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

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
    <Page>
      <PageHeader
        eyebrow="CONNECTORS"
        eyebrowIcon={<SparkleRegular />}
        title="语音识别连接器"
        description="声笺不内置语音识别。把录音发送给你配置的 HTTP 服务，由它返回带时间戳的转写。"
        actions={
          session?.canWrite ? (
            <Button appearance="primary" size="large" icon={<AddRegular />} onClick={openCreate}>
              添加连接器
            </Button>
          ) : undefined
        }
      />

      {!session?.canWrite && (
        <ReadOnlyNotice message="公开只读模式下可以查看连接器能力，登录后才能新增或修改。" />
      )}

      {connectors.length === 0 ? (
        <EmptyState
          icon={<ServerRegular />}
          title="还没有连接器"
          description="配置一个兼容的 HTTP 语音识别服务。项目内置了一个模拟连接器，可用于体验完整流程。"
          action={
            session?.canWrite ? (
              <div className={styles.runRow} style={{ justifyContent: 'center' }}>
                <Button appearance="primary" icon={<AddRegular />} onClick={openCreate}>
                  添加第一个连接器
                </Button>
                <code className={styles.code}>npm run connector</code>
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.grid}>
          {connectors.map(connector => (
            <article
              key={connector.id}
              className={styles.card}
              style={connector.enabled ? undefined : { opacity: 0.72 }}
            >
              <div className={styles.cardTop}>
                <span className={styles.cardIcon}>
                  <ServerRegular />
                </span>
                <div className={styles.cardTitleBlock}>
                  <h3 className={styles.cardTitle}>{connector.name}</h3>
                  <span className={styles.state}>
                    <i
                      className={`${styles.stateDot}${connector.enabled ? ` ${styles.stateDotOn}` : ''}`}
                    />
                    {connector.enabled ? '已启用' : '已停用'}
                  </span>
                </div>
                {session?.canWrite && (
                  <Switch
                    checked={connector.enabled}
                    disabled={busyId === connector.id}
                    onChange={() => void toggleEnabled(connector)}
                    aria-label={connector.enabled ? '停用连接器' : '启用连接器'}
                  />
                )}
              </div>

              <code className={styles.url} title={connector.url}>
                {connector.url}
              </code>

              <div className={styles.caps}>
                <Badge
                  appearance="tint"
                  color={connector.streaming ? 'success' : 'subtle'}
                  icon={<SoundSourceRegular />}
                >
                  {connector.streaming ? '流式输出' : '整段输出'}
                </Badge>
                <Badge appearance="tint" color="informative" icon={<GaugeRegular />}>
                  最大并发 {connector.maxConcurrency}
                </Badge>
                <Badge appearance="tint" color="informative">
                  推荐 {connector.recommendedConcurrency}
                </Badge>
                {connector.language && (
                  <Badge appearance="tint" color="subtle">
                    {connector.language}
                  </Badge>
                )}
              </div>

              <div className={styles.stats}>
                <span>
                  <strong className={styles.statStrong}>{connector.activeJobs ?? 0}</strong> 进行中
                </span>
                <span>
                  <strong className={styles.statStrong}>{connector.recordingCount ?? 0}</strong> 条录音
                </span>
                <span>
                  <strong className={styles.statStrong}>
                    {connector.authType === 'none'
                      ? '无'
                      : connector.authType === 'bearer'
                        ? 'Bearer'
                        : 'Header'}
                  </strong>{' '}
                  认证
                </span>
              </div>

              {session?.canWrite && (
                <div className={styles.cardActions}>
                  <Button
                    appearance="secondary"
                    size="small"
                    icon={<EditRegular />}
                    onClick={() => {
                      setEditing(connector)
                      setFormOpen(true)
                    }}
                  >
                    编辑
                  </Button>
                  <Button
                    appearance="secondary"
                    size="small"
                    icon={<DeleteRegular />}
                    onClick={() => setDeleting(connector)}
                  >
                    删除
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Panel>
        <PanelBody flush>
          <Accordion multiple collapsible>
            <AccordionItem value="protocol">
              <AccordionHeader expandIconPosition="end">
                <span className={styles.protocolHead}>
                  <span className={styles.protocolIcon}>
                    <ServerRegular />
                  </span>
                  <span>
                    <span className={styles.protocolTitle}>连接器协议</span>
                    <span className={styles.protocolText}>
                      一个 URL 同时承担能力声明与转写请求。支持流式 SSE、NDJSON 或整段 JSON。
                    </span>
                  </span>
                </span>
              </AccordionHeader>
              <AccordionPanel>
                <div className={styles.steps}>
                  <div className={styles.step}>
                    <span className={styles.stepNum}>01</span>
                    <div>
                      <h4 className={styles.stepTitle}>声明能力</h4>
                      <p className={styles.stepText}>
                        对同一个 URL 发起 GET，返回并发与流式能力。也可以在表单里手动填写。
                      </p>
                      <pre className={styles.code}>{`{
  "name": "我的识别服务",
  "max_concurrency": 2,
  "recommended_concurrency": 1,
  "streaming": true,
  "language": "zh"
}`}</pre>
                    </div>
                  </div>
                  <div className={styles.step}>
                    <span className={styles.stepNum}>02</span>
                    <div>
                      <h4 className={styles.stepTitle}>提交录音</h4>
                      <p className={styles.stepText}>
                        POST <code>multipart/form-data</code>，字段包含 <code>file</code>、<code>stream</code>、
                        <code>duration_ms</code>、<code>recording_id</code> 与可选 <code>language</code>。
                      </p>
                    </div>
                  </div>
                  <div className={styles.step}>
                    <span className={styles.stepNum}>03</span>
                    <div>
                      <h4 className={styles.stepTitle}>返回时间戳片段</h4>
                      <p className={styles.stepText}>
                        整段模式返回 JSON；流式模式使用 SSE，每完成一句推送一个 segment。
                      </p>
                      <div className={styles.columns}>
                        <pre className={styles.code}>{`{
  "language": "zh",
  "duration_ms": 12000,
  "segments": [
    { "start_ms": 0, "end_ms": 2400, "text": "你好。" },
    { "start_ms": 2400, "end_ms": 6100, "text": "这是一段录音。" }
  ]
}`}</pre>
                        <pre className={styles.code}>{`event: segment
data: {"start_ms":0,"end_ms":2400,"text":"你好。"}

event: done
data: {"duration_ms":12000}`}</pre>
                      </div>
                      <p className={styles.stepText} style={{ marginTop: 8 }}>
                        也兼容 <code>start</code> / <code>end</code> 秒级时间戳。模拟连接器不会真正识别音频，只用于演示流程。
                      </p>
                    </div>
                  </div>
                  <div className={styles.runRow}>
                    <code className={styles.code}>npm run connector</code>
                    <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>
                      启动内置模拟连接器（http://127.0.0.1:9100/transcribe）
                    </Text>
                    <Button
                      appearance="transparent"
                      size="small"
                      icon={<CopyRegular />}
                      onClick={() => {
                        void navigator.clipboard.writeText('http://127.0.0.1:9100/transcribe')
                        toast('地址已复制')
                      }}
                    >
                      复制地址
                    </Button>
                  </div>
                </div>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </PanelBody>
      </Panel>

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
    </Page>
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
  const styles = useStyles()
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
          <Button appearance="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button
            type="submit"
            form="connector-form"
            appearance="primary"
            disabled={saving}
            icon={saving ? <Spinner size={16} /> : <AddRegular />}
          >
            {connector ? '保存修改' : '添加连接器'}
          </Button>
        </>
      }
    >
      <form id="connector-form" className={styles.formStack} onSubmit={submit}>
        <div className={styles.formGrid}>
          <Field label="名称" required>
            <Input
              value={form.name}
              onChange={event => patch('name', event.target.value)}
              placeholder="例如：本地 Whisper"
              maxLength={80}
              required
              autoFocus
            />
          </Field>
          <Field label="语言（可选）">
            <Input
              value={form.language}
              onChange={event => patch('language', event.target.value)}
              placeholder="zh / en / auto"
              maxLength={40}
            />
          </Field>
        </div>

        <Field
          label="连接器 URL"
          required
          hint="同时用于 GET 能力声明和 POST 转写请求。支持 http 与 https。"
        >
          <div className={styles.urlRow}>
            <Input
              className={styles.urlInput}
              value={form.url}
              onChange={event => patch('url', event.target.value)}
              placeholder="https://asr.example.com/transcribe"
              required
            />
            <Button
              type="button"
              appearance="secondary"
              icon={discovering ? <Spinner size={15} /> : <ArrowSyncRegular />}
              onClick={() => void discover()}
              disabled={discovering}
            >
              读取能力
            </Button>
          </div>
        </Field>

        <div className={styles.formGrid}>
          <Field label="认证方式">
            <Select
              value={form.authType}
              onChange={event => patch('authType', event.target.value as ConnectorInput['authType'])}
            >
              <option value="none">无需认证</option>
              <option value="bearer">Bearer Token</option>
              <option value="header">自定义请求头</option>
            </Select>
          </Field>
          {form.authType === 'header' && (
            <Field label="请求头名称">
              <Input
                value={form.authHeader}
                onChange={event => patch('authHeader', event.target.value)}
                placeholder="X-API-Key"
              />
            </Field>
          )}
          {form.authType !== 'none' && (
            <Field
              label={form.authType === 'bearer' ? 'Token' : '请求头值'}
              hint={connector?.authTokenSet ? '已保存令牌，留空不会覆盖。' : undefined}
            >
              <Input
                type="password"
                value={form.authToken}
                onChange={event => patch('authToken', event.target.value)}
                placeholder={connector?.authTokenSet ? '已保存，留空保持不变' : '输入认证令牌'}
                autoComplete="off"
              />
            </Field>
          )}
        </div>

        <div className={styles.formSection}>
          <div>
            <h4 className={styles.formSectionTitle}>能力声明</h4>
            <p className={styles.formSectionText}>
              这些值决定后端如何调度请求，以及前端如何呈现结果。
            </p>
          </div>
          <div className={styles.formGridThree}>
            <Field label="最大并发" hint="硬上限，默认 1">
              <Input
                type="number"
                min={1}
                max={64}
                value={String(form.maxConcurrency)}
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
            </Field>
            <Field label="推荐并发" hint="建议调度数量，默认 1">
              <Input
                type="number"
                min={1}
                max={form.maxConcurrency}
                value={String(form.recommendedConcurrency)}
                onChange={event =>
                  patch(
                    'recommendedConcurrency',
                    Math.min(Number(event.target.value) || 1, form.maxConcurrency),
                  )
                }
                required
              />
            </Field>
            <Field
              label="输出方式"
              hint={form.streaming ? '每完成一句就推送，前端实时显示。' : '整个文件完成后一次性返回。'}
            >
              <Switch
                checked={form.streaming}
                onChange={(_event, data) => patch('streaming', Boolean(data.checked))}
                label={form.streaming ? '流式输出' : '整段输出'}
              />
            </Field>
          </div>
        </div>

        <Switch
          checked={form.enabled}
          onChange={(_event, data) => patch('enabled', Boolean(data.checked))}
          label={
            <span>
              <span style={{ display: 'block', fontWeight: tokens.fontWeightSemibold }}>启用这个连接器</span>
              <span style={{ display: 'block', fontSize: 11, color: tokens.colorNeutralForeground3 }}>
                停用后不会接受新的转写任务。
              </span>
            </span>
          }
        />

        {error && <ErrorBar message={error} />}

        <p className={styles.modalHint}>
          协议示例可在页面底部的「连接器协议」中查看。
        </p>
      </form>
    </Modal>
  )
}
