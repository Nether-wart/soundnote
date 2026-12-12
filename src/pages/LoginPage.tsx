import { Button, Field, Input, makeStyles, tokens } from '@fluentui/react-components'
import {
  ArrowRightRegular,
  EyeOffRegular,
  EyeRegular,
  LockClosedRegular,
  PersonRegular,
} from '@fluentui/react-icons'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { AuthShell } from '../components/AuthShell'
import { ErrorBar, Spinner } from '../components/ui'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import type { SessionState } from '../types'

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '16px',
  },
  submit: {
    width: '100%',
    marginTop: '4px',
  },
  footerText: {
    margin: 0,
  },
  inlineLink: {
    marginLeft: '6px',
    color: tokens.colorBrandForeground1,
    ':hover': {
      textDecoration: 'underline',
    },
  },
})

export function LoginPage() {
  const styles = useStyles()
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
          <p className={styles.footerText}>
            当前实例为{session?.privacyMode === 'public' ? '完全公开' : '公开只读'}模式。
            <Link to="/" className={styles.inlineLink}>
              直接进入档案
            </Link>
          </p>
        ) : (
          <p className={styles.footerText}>单用户实例 · 只有一个账号</p>
        )
      }
    >
      <form className={styles.form} onSubmit={submit}>
        <Field label="用户名" required>
          <Input
            value={username}
            onChange={event => setUsername(event.target.value)}
            placeholder="输入用户名"
            autoComplete="username"
            contentBefore={<PersonRegular />}
            autoFocus
            required
          />
        </Field>

        <Field label="密码" required>
          <Input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={event => setPassword(event.target.value)}
            placeholder="输入密码"
            autoComplete="current-password"
            contentBefore={<LockClosedRegular />}
            contentAfter={
              <Button
                type="button"
                appearance="transparent"
                size="small"
                icon={showPassword ? <EyeOffRegular /> : <EyeRegular />}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPassword(value => !value)}
              />
            }
            required
          />
        </Field>

        {error && <ErrorBar message={error} />}

        <Button
          type="submit"
          appearance="primary"
          size="large"
          className={styles.submit}
          disabled={loading}
          icon={loading ? <Spinner size={17} /> : <ArrowRightRegular />}
        >
          登录
        </Button>
      </form>
    </AuthShell>
  )
}
