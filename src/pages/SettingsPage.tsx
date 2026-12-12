import {
  Button,
  Field,
  Input,
  Radio,
  RadioGroup,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components'
import {
  DatabaseRegular,
  EyeRegular,
  GlobeRegular,
  HardDriveRegular,
  InfoRegular,
  KeyRegular,
  LockClosedRegular,
  PersonRegular,
  ServerRegular,
  ShieldCheckmarkRegular,
  SignOutRegular,
  SparkleRegular,
} from '@fluentui/react-icons'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { ErrorBar, Page, PageHeader, Panel, PanelBody, ReadOnlyNotice, SectionTitle, Spinner } from '../components/ui'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import { privacyLabel } from '../lib/format'
import type { PrivacyMode, SettingsInfo } from '../types'

const MODES: {
  id: PrivacyMode
  title: string
  short: string
  description: string
  icon: typeof LockClosedRegular
  tone: 'brand' | 'success' | 'warning'
}[] = [
  {
    id: 'private',
    title: '私有',
    short: '只有登录后可读写',
    description: '默认模式。未登录访客无法查看任何录音、文字或文件。',
    icon: LockClosedRegular,
    tone: 'brand',
  },
  {
    id: 'public_read',
    title: '公开只读',
    short: '未登录可浏览',
    description: '任何访问者都能查看录音、播放音频和搜索；只有登录后才能修改。',
    icon: EyeRegular,
    tone: 'success',
  },
  {
    id: 'public',
    title: '完全公开',
    short: '无需登录即完全权限',
    description: '任何访问者都能上传、转写、编辑和删除。只适合完全可信的局域网或演示环境。',
    icon: GlobeRegular,
    tone: 'warning',
  },
]

const useStyles = makeStyles({
  modeGroup: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '8px',
  },
  modeRow: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '12px',
    width: '100%',
    padding: '12px 14px',
    backgroundColor: tokens.colorNeutralBackground4,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
    transitionProperty: 'border-color, background-color',
    transitionDuration: '0.14s',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground4Hover,
      border: `1px solid ${tokens.colorNeutralStroke1}`,
    },
  },
  modeRowActive: {
    border: `1px solid ${tokens.colorBrandStroke1}`,
    backgroundColor: tokens.colorBrandBackground2,
  },
  modeContent: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '12px',
    flexGrow: 1,
    minWidth: 0,
  },
  modeIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '30px',
    height: '30px',
    fontSize: '16px',
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
  },
  modeIconSuccess: {
    color: tokens.colorPaletteGreenForeground1,
    backgroundColor: tokens.colorPaletteGreenBackground1,
  },
  modeIconWarning: {
    color: tokens.colorPaletteMarigoldForeground1,
    backgroundColor: tokens.colorPaletteMarigoldBackground1,
  },
  modeIconBrand: {
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  modeText: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
    minWidth: 0,
  },
  modeTitle: {
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  modeShort: {
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  modeDescription: {
    marginTop: '2px',
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground2,
  },
  note: {
    display: 'flex',
    alignItems: 'flex-start',
    columnGap: '8px',
    marginTop: '14px',
    padding: '10px 12px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: tokens.borderRadiusMedium,
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    columnGap: '20px',
    rowGap: '20px',
    alignItems: 'start',
    '@media (max-width: 900px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
  },
  passwordGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    columnGap: '12px',
    rowGap: '12px',
    '@media (max-width: 900px)': {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    rowGap: '10px',
    flexWrap: 'wrap',
  },
  infoRow: {
    display: 'grid',
    gridTemplateColumns: '30px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '12px',
    paddingTop: '10px',
    paddingBottom: '10px',
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    ':last-child': {
      borderBottom: '0',
    },
  },
  infoIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    fontSize: '15px',
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: tokens.borderRadiusMedium,
  },
  infoIconSuccess: {
    color: tokens.colorPaletteGreenForeground1,
    backgroundColor: tokens.colorPaletteGreenBackground1,
  },
  infoIconWarning: {
    color: tokens.colorPaletteMarigoldForeground1,
    backgroundColor: tokens.colorPaletteMarigoldBackground1,
  },
  infoText: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  infoLabel: {
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground1,
  },
  infoHint: {
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
  },
  infoValue: {
    fontSize: tokens.fontSizeBase200,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground2,
  },
  infoValueMuted: {
    color: tokens.colorNeutralForeground4,
  },
  hintBox: {
    padding: '12px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: tokens.borderRadiusMedium,
  },
  inlineLink: {
    marginLeft: '6px',
    color: tokens.colorBrandForeground1,
    ':hover': {
      textDecoration: 'underline',
    },
  },
  about: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase400,
    color: tokens.colorNeutralForeground2,
  },
})

export function SettingsPage() {
  const styles = useStyles()
  const { session, refresh, logout } = useSession()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [info, setInfo] = useState<SettingsInfo | null>(null)
  const [pendingMode, setPendingMode] = useState<PrivacyMode | null>(null)
  const [savingMode, setSavingMode] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' })
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  useEffect(() => {
    if (!session?.canRead) return
    api.get<SettingsInfo>('/api/settings').then(setInfo).catch(() => {})
  }, [session?.canRead, session?.privacyMode])

  const applyMode = async (mode: PrivacyMode) => {
    setSavingMode(true)
    try {
      await api.patch('/api/settings/privacy', { privacyMode: mode })
      await refresh()
      setPendingMode(null)
      toast(`隐私模式已切换为「${privacyLabel(mode)}」`)
    } catch (error) {
      toast(error instanceof Error ? error.message : '切换失败', 'error')
    } finally {
      setSavingMode(false)
    }
  }

  const requestMode = (mode: PrivacyMode) => {
    if (mode === session?.privacyMode) return
    if (mode === 'public') setPendingMode(mode)
    else void applyMode(mode)
  }

  const changePassword = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordError(null)
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError('两次输入的新密码不一致')
      return
    }
    setPasswordLoading(true)
    try {
      await api.patch('/api/auth/password', {
        currentPassword: passwordForm.current,
        newPassword: passwordForm.next,
      })
      setPasswordForm({ current: '', next: '', confirm: '' })
      toast('密码已更新')
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : '修改密码失败')
    } finally {
      setPasswordLoading(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    toast('已退出登录', 'info')
    navigate('/')
  }

  return (
    <Page>
      <PageHeader
        eyebrow="SETTINGS"
        eyebrowIcon={<SparkleRegular />}
        title="设置"
        description="隐私模式决定未登录访客能做什么。单用户实例只有一个管理员账号。"
      />

      {!session?.authenticated && (
        <ReadOnlyNotice message="当前未登录。隐私模式等安全设置只有登录后才能修改。" />
      )}

      <Panel>
        <PanelBody>
          <SectionTitle
            icon={<ShieldCheckmarkRegular />}
            hint={`当前：${privacyLabel(session?.privacyMode || 'private')}`}
          >
            隐私模式
          </SectionTitle>
          <div style={{ height: 14 }} />
          <RadioGroup
            value={session?.privacyMode || 'private'}
            onChange={(_event, data) => requestMode(data.value as PrivacyMode)}
            disabled={!session?.authenticated || savingMode}
            className={styles.modeGroup}
          >
            {MODES.map(mode => {
              const Icon = mode.icon
              const active = session?.privacyMode === mode.id
              return (
                <Radio
                  key={mode.id}
                  value={mode.id}
                  className={mergeClasses(styles.modeRow, active && styles.modeRowActive)}
                  label={
                    <span className={styles.modeContent}>
                      <span
                        className={mergeClasses(
                          styles.modeIcon,
                          mode.tone === 'success' && styles.modeIconSuccess,
                          mode.tone === 'warning' && styles.modeIconWarning,
                          mode.tone === 'brand' && styles.modeIconBrand,
                        )}
                      >
                        <Icon />
                      </span>
                      <span className={styles.modeText}>
                        <span className={styles.modeTitle}>
                          {mode.title}
                          <span className={styles.modeShort}> · {mode.short}</span>
                        </span>
                        <span className={styles.modeDescription}>{mode.description}</span>
                      </span>
                    </span>
                  }
                />
              )
            })}
          </RadioGroup>
          <p className={styles.note}>
            <InfoRegular style={{ marginTop: 2 }} />
            出于安全考虑，即使处于「完全公开」模式，隐私模式本身仍然只有登录后才能修改。
          </p>
        </PanelBody>
      </Panel>

      <div className={styles.columns}>
        <Panel>
          <PanelBody>
            <SectionTitle icon={<PersonRegular />}>管理员账号</SectionTitle>
            <div style={{ height: 14 }} />
            {session?.authenticated ? (
              <form className={styles.stack} onSubmit={changePassword}>
                <div className={styles.passwordGrid}>
                  <Field label="当前密码" required>
                    <Input
                      type="password"
                      value={passwordForm.current}
                      onChange={event =>
                        setPasswordForm(current => ({ ...current, current: event.target.value }))
                      }
                      autoComplete="current-password"
                      required
                    />
                  </Field>
                  <Field label="新密码" required>
                    <Input
                      type="password"
                      value={passwordForm.next}
                      onChange={event => setPasswordForm(current => ({ ...current, next: event.target.value }))}
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </Field>
                  <Field label="确认新密码" required>
                    <Input
                      type="password"
                      value={passwordForm.confirm}
                      onChange={event =>
                        setPasswordForm(current => ({ ...current, confirm: event.target.value }))
                      }
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </Field>
                </div>
                {passwordError && <ErrorBar message={passwordError} />}
                <div className={styles.actions}>
                  <Button
                    type="submit"
                    appearance="primary"
                    disabled={passwordLoading}
                    icon={passwordLoading ? <Spinner size={16} /> : <KeyRegular />}
                  >
                    更新密码
                  </Button>
                  <Button
                    type="button"
                    appearance="secondary"
                    icon={<SignOutRegular />}
                    onClick={() => void handleLogout()}
                  >
                    退出登录
                  </Button>
                </div>
              </form>
            ) : (
              <div className={styles.hintBox}>
                你正在以访客身份浏览。
                <Link to="/login" className={styles.inlineLink}>
                  登录管理员账号
                </Link>
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelBody>
            <SectionTitle icon={<ServerRegular />}>系统信息</SectionTitle>
            <div style={{ height: 10 }} />
            <div className={styles.infoRow}>
              <span className={styles.infoIcon}>
                <InfoRegular />
              </span>
              <span className={styles.infoText}>
                <span className={styles.infoLabel}>应用</span>
                <span className={styles.infoHint}>声笺 Soundnote</span>
              </span>
              <span className={styles.infoValue}>v{info?.version || '1.0.0'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoIcon}>
                <ServerRegular />
              </span>
              <span className={styles.infoText}>
                <span className={styles.infoLabel}>Node.js</span>
                <span className={styles.infoHint}>服务端运行时</span>
              </span>
              <span className={styles.infoValue}>{info?.node || '—'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={mergeClasses(styles.infoIcon, styles.infoIconSuccess)}>
                <HardDriveRegular />
              </span>
              <span className={styles.infoText}>
                <span className={styles.infoLabel}>上传上限</span>
                <span className={styles.infoHint}>单个音频文件最大体积</span>
              </span>
              <span className={styles.infoValue}>{info?.maxUploadMb || 512} MB</span>
            </div>
            <div className={styles.infoRow}>
              <span className={mergeClasses(styles.infoIcon, styles.infoIconWarning)}>
                <DatabaseRegular />
              </span>
              <span className={styles.infoText}>
                <span className={styles.infoLabel}>数据库</span>
                <span className={styles.infoHint}>SQLite · 本地文件</span>
              </span>
              <span className={mergeClasses(styles.infoValue, styles.infoValueMuted)}>本地</span>
            </div>
          </PanelBody>
        </Panel>
      </div>

      <Panel>
        <PanelBody>
          <SectionTitle icon={<InfoRegular />}>关于声笺</SectionTitle>
          <div style={{ height: 12 }} />
          <p className={styles.about}>
            语音识别完全由你配置的 HTTP 连接器完成。声笺负责保存音频、调度任务、接收带时间戳的片段，并把它们变成可搜索、可回听的文字。
            所有数据默认保存在服务器本地，不依赖第三方云服务。
          </p>
        </PanelBody>
      </Panel>

      {pendingMode === 'public' && (
        <ConfirmModal
          title="切换到完全公开模式？"
          message="任何能访问此地址的人都可以上传、转写、编辑和删除你的录音。请确认实例只暴露在可信网络中。"
          confirmLabel="仍然切换"
          danger
          onClose={() => setPendingMode(null)}
          onConfirm={() => applyMode('public')}
        />
      )}
    </Page>
  )
}
