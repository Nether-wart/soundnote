import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import type { SessionState } from '../types'
import { AuthShell } from '../components/AuthShell'
import { Spinner } from '../components/Feedback'

export function LoginPage() {
  const { session, refresh } = useSession()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (session?.authenticated) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await api.post<SessionState>('/api/auth/login', { username, password })
      await refresh()
      toast('欢迎回来')
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败')
    } finally {
      setLoading(false)
    }
  }

  const isOpen = session?.privacyMode !== 'private'

  return (
    <AuthShell
      eyebrow="WELCOME BACK"
      title="回到你的声音里"
      subtitle="登录后可以管理隐私设置、连接器与所有录音。"
      footer={
        isOpen ? (
          <p>
            当前实例为{ session?.privacyMode === 'public' ? '完全公开' : '公开只读' }模式。
            <Link to="/">直接进入档案</Link>
          </p>
        ) : (
          <p>单用户实例 · 只有一个账号</p>
        )
      }
    >
      <form className="stack" onSubmit={submit}>
        <label className="field field--icon">
          <span>用户名</span>
          <div className="input-with-icon">
            <UserRound size={17} />
            <input
              value={username}
              onChange={event => setUsername(event.target.value)}
              placeholder="输入用户名"
              autoComplete="username"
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
              placeholder="输入密码"
              autoComplete="current-password"
              required
            />
            <button type="button" className="input-icon-button" onClick={() => setShowPassword(value => !value)} aria-label="切换密码可见性">
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="button button--primary button--wide" disabled={loading}>
          {loading ? <Spinner size={17} /> : <ArrowRight size={17} />}
          登录
        </button>
      </form>
    </AuthShell>
  )
}
