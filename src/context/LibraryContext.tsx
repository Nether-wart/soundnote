import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../api'
import type { Connector, Group } from '../types'
import { useSession } from './SessionContext'

interface LibraryContextValue {
  groups: Group[]
  connectors: Connector[]
  groupsLoading: boolean
  connectorsLoading: boolean
  refreshGroups: () => Promise<void>
  refreshConnectors: () => Promise<void>
  refreshLibrary: () => Promise<void>
}

const LibraryContext = createContext<LibraryContextValue | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { session } = useSession()
  const [groups, setGroups] = useState<Group[]>([])
  const [connectors, setConnectors] = useState<Connector[]>([])
  const [groupsLoading, setGroupsLoading] = useState(false)
  const [connectorsLoading, setConnectorsLoading] = useState(false)

  const refreshGroups = useCallback(async () => {
    if (!session?.canRead) {
      setGroups([])
      return
    }
    setGroupsLoading(true)
    try {
      const data = await api.get<{ groups: Group[] }>('/api/groups')
      setGroups(data.groups)
    } catch {
      // Pages can surface their own errors; navigation stays quiet.
    } finally {
      setGroupsLoading(false)
    }
  }, [session?.canRead])

  const refreshConnectors = useCallback(async () => {
    if (!session?.canRead) {
      setConnectors([])
      return
    }
    setConnectorsLoading(true)
    try {
      const data = await api.get<{ connectors: Connector[] }>('/api/connectors')
      setConnectors(data.connectors)
    } catch {
      // Keep the last known list.
    } finally {
      setConnectorsLoading(false)
    }
  }, [session?.canRead])

  const refreshLibrary = useCallback(async () => {
    await Promise.all([refreshGroups(), refreshConnectors()])
  }, [refreshGroups, refreshConnectors])

  useEffect(() => {
    void refreshLibrary()
  }, [refreshLibrary, session?.authenticated, session?.privacyMode])

  const value = useMemo(
    () => ({
      groups,
      connectors,
      groupsLoading,
      connectorsLoading,
      refreshGroups,
      refreshConnectors,
      refreshLibrary,
    }),
    [groups, connectors, groupsLoading, connectorsLoading, refreshGroups, refreshConnectors, refreshLibrary],
  )

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary() {
  const context = useContext(LibraryContext)
  if (!context) throw new Error('useLibrary must be used inside LibraryProvider')
  return context
}
