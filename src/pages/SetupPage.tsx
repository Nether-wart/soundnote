import { Button, Field, Input, makeStyles, tokens } from '@fluentui/react-components'
import {
  ArrowRightRegular,
  EyeOffRegular,
  EyeRegular,
  LockClosedRegular,
  PersonRegular,
} from '@fluentui/react-icons'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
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
})

export function SetupPage() {
  const styles = useStyles()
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
      <form className={styles.form} onSubmit={submit}>
        <Field label="用户名" required>
          <Input
            value={username}
            onChange={event => setUsername(event.target.value)}
            placeholder="至少 3 个字符"
            autoComplete="username"
            contentBefore={<PersonRegular />}
            minLength={3}
            maxLength={32}
            autoFocus
            required
          />
        </Field>

        <Field label="密码" required>
          <Input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={event => setPassword(event.target.value)}
            placeholder="至少 8 个字符"
            autoComplete="new-password"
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
            minLength={8}
            required
          />
        </Field>

        <Field label="确认密码" required>
          <Input
            type={showPassword ? 'text' : 'password'}
            value={confirm}
            onChange={event => setConfirm(event.target.value)}
            placeholder="再次输入密码"
            autoComplete="new-password"
            contentBefore={<LockClosedRegular />}
            minLength={8}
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
          开始使用
        </Button>
      </form>
    </AuthShell>
  )
}
