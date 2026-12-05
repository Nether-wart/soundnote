import {
  Check,
  Eye,
  Globe2,
  HardDrive,
  Info,
  KeyRound,
  LockKeyhole,
  LogOut,
  Server,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { ConfirmModal } from '../components/ConfirmModal'
import { Spinner } from '../components/Feedback'
import { ReadOnlyNotice } from '../components/Text'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import { privacyLabel } from '../lib/format'
import type { PrivacyMode, SettingsInfo } from '../types'

const MODES: {
  id: PrivacyMode
  title: string
  short: string
  description: string
  icon: typeof LockKeyhole
  tone: string
}[] = [
  {
    id: 'private',
    title: '私有',
    short: '只有登录后可读写',
    description: '默认模式。未登录访客无法查看任何录音、文字或文件。',
    icon: LockKeyhole,
    tone: 'orange',
  },
  {
    id: 'public_read',
    title: '公开只读',
    short: '未登录可浏览',
    description: '任何访问者都能查看录音、播放音频和搜索；只有登录后才能修改。',
    icon: Eye,
    tone: 'teal',
  },
  {
    id: 'public',
    title: '完全公开',
    short: '无需登录即完全权限',
    description: '任何访问者都能上传、转写、编辑和删除。只适合完全可信的局域网或演示环境。',
    icon: Globe2,
    tone: 'red',
  },
]

export function SettingsPage() {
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
    <div className="page settings-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <Sparkles size={14} />
            SETTINGS
          </span>
          <h1>设置</h1>
          <p>隐私模式决定未登录访客能做什么。单用户实例只有一个管理员账号。</p>
        </div>
      </header>

      {!session?.authenticated && (
        <ReadOnlyNotice message="当前未登录。隐私模式等安全设置只有登录后才能修改。" />
      )}

      <section className="settings-section">
        <div className="settings-section__head">
          <span className="settings-section__icon">
            <ShieldCheck size={19} />
          </span>
          <div>
            <h2>隐私模式</h2>
            <p>
              当前：<strong>{privacyLabel(session?.privacyMode || 'private')}</strong>
            </p>
          </div>
        </div>

        <div className="privacy-grid">
          {MODES.map(mode => {
            const Icon = mode.icon
            const active = session?.privacyMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                className={`privacy-card privacy-card--${mode.tone} ${active ? 'privacy-card--active' : ''}`}
                onClick={() => requestMode(mode.id)}
                disabled={!session?.authenticated || savingMode}
                aria-pressed={active}
              >
                <span className="privacy-card__top">
                  <span className="privacy-card__icon">
                    <Icon size={20} />
                  </span>
                  {active && (
                    <span className="privacy-card__check">
                      <Check size={14} />
                    </span>
                  )}
                </span>
                <strong>{mode.title}</strong>
                <span className="privacy-card__short">{mode.short}</span>
                <p>{mode.description}</p>
              </button>
            )
          })}
        </div>
        <p className="settings-note">
          <Info size={15} />
          出于安全考虑，即使处于「完全公开」模式，隐私模式本身仍然只有登录后才能修改。
        </p>
      </section>

      <div className="settings-columns">
        <section className="settings-section">
          <div className="settings-section__head">
            <span className="settings-section__icon settings-section__icon--teal">
              <UserRound size={19} />
            </span>
            <div>
              <h2>管理员账号</h2>
              <p>{session?.authenticated ? session.user?.username : '尚未登录'}</p>
            </div>
          </div>

          {session?.authenticated ? (
            <form className="stack" onSubmit={changePassword}>
              <div className="form-grid form-grid--three">
                <label className="field">
                  <span>当前密码</span>
                  <input
                    type="password"
                    value={passwordForm.current}
                    onChange={event => setPasswordForm(current => ({ ...current, current: event.target.value }))}
                    autoComplete="current-password"
                    required
                  />
                </label>
                <label className="field">
                  <span>新密码</span>
                  <input
                    type="password"
                    value={passwordForm.next}
                    onChange={event => setPasswordForm(current => ({ ...current, next: event.target.value }))}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
                <label className="field">
                  <span>确认新密码</span>
                  <input
                    type="password"
                    value={passwordForm.confirm}
                    onChange={event => setPasswordForm(current => ({ ...current, confirm: event.target.value }))}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
              </div>
              {passwordError && <div className="form-error">{passwordError}</div>}
              <div className="settings-actions">
                <button type="submit" className="button button--primary" disabled={passwordLoading}>
                  {passwordLoading ? <Spinner size={16} /> : <KeyRound size={16} />}
                  更新密码
                </button>
                <button type="button" className="button button--ghost" onClick={handleLogout}>
                  <LogOut size={16} />
                  退出登录
                </button>
              </div>
            </form>
          ) : (
            <div className="hint-box">
              你正在以访客身份浏览。
              <a href="/login">登录管理员账号</a>
            </div>
          )}
        </section>

        <section className="settings-section">
          <div className="settings-section__head">
            <span className="settings-section__icon settings-section__icon--blue">
              <Server size={19} />
            </span>
            <div>
              <h2>系统信息</h2>
              <p>本实例运行在你自己的服务器上。</p>
            </div>
          </div>
          <dl className="system-list">
            <div>
              <dt>应用</dt>
              <dd>{info?.app || '声笺 Soundnote'}</dd>
            </div>
            <div>
              <dt>版本</dt>
              <dd>{info?.version || '1.0.0'}</dd>
            </div>
            <div>
              <dt>Node.js</dt>
              <dd>{info?.node || '—'}</dd>
            </div>
            <div>
              <dt>
                <HardDrive size={14} /> 上传上限
              </dt>
              <dd>{info?.maxUploadMb || 512} MB</dd>
            </div>
            <div>
              <dt>数据库</dt>
              <dd>SQLite · 本地文件</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="settings-section settings-section--about">
        <div className="settings-section__head">
          <span className="settings-section__icon settings-section__icon--plum">
            <Info size={19} />
          </span>
          <div>
            <h2>关于声笺</h2>
            <p>录音、转写、分组、日历与搜索，一套单用户的声音档案。</p>
          </div>
        </div>
        <p className="about-copy">
          语音识别完全由你配置的 HTTP 连接器完成。声笺负责保存音频、调度任务、接收带时间戳的片段，并把它们变成可搜索、可回听的文字。
          所有数据默认保存在服务器本地，不依赖第三方云服务。
        </p>
      </section>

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
    </div>
  )
}
