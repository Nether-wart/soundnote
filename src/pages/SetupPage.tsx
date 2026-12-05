import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import type { SessionState } from '../types'
import { AuthShell } from '../components/AuthShell'
import { Spinner } from '../components/Feedback'

export function SetupPage() {
  const navigate = useNavigate()
  const { refresh } = useSession()
  const { toast } = useToast()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError('两次输入的密码不一致')
      return
    }
    setLoading(true)
    try {
      await api.post<SessionState>('/api/auth/setup', { username, password })
      await refresh()
      toast('欢迎使用声笺，你的声音档案已创建')
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '初始化失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="FIRST RUN"
      title="创建你的声音档案"
      subtitle="这是单用户实例。第一个账号将成为唯一的管理者，隐私模式默认为「私有」。"
    >
      <form className="stack" onSubmit={submit}>
        <label className="field field--icon">
          <span>用户名</span>
          <div className="input-with-icon">
            <UserRound size={17} />
            <input
              value={username}
              onChange={event => setUsername(event.target.value)}
              placeholder="至少 3 个字符"
              autoComplete="username"
              minLength={3}
              maxLength={32}
              autoFocus
              required
            />
          </div>
        </label>

        <label className="field field--icon">
          <span>密码</span>
          <div className="input-with-icon">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="至少 8 个字符"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <button type="button" className="input-icon-button" onClick={() => setShowPassword(value => !value)} aria-label="切换密码可见性">
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        <label className="field field--icon">
          <span>确认密码</span>
          <div className="input-with-icon">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirm}
              onChange={event => setConfirm(event.target.value)}
              placeholder="再次输入密码"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>
        </label>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="button button--primary button--wide" disabled={loading}>
          {loading ? <Spinner size={17} /> : <ArrowRight size={17} />}
          开始使用
        </button>
      </form>
    </AuthShell>
  )
}
