import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api'
import type { SessionState } from '../types'

interface SessionContextValue {
  session: SessionState | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  logout: () => Promise<void>
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const next = await api.get<SessionState>('/api/auth/me')
      setSession(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法读取会话状态')
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    await api.post('/api/auth/logout')
    await refresh()
  }, [refresh])

  useEffect(() => {
    void refresh()
    const handler = () => void refresh()
    window.addEventListener('soundnote:unauthorized', handler)
    return () => window.removeEventListener('soundnote:unauthorized', handler)
  }, [refresh])

  const value = useMemo(
    () => ({ session, loading, error, refresh, logout }),
    [session, loading, error, refresh, logout],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used inside SessionProvider')
  return context
}
