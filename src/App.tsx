import { Button, Spinner as FluentSpinner, Text, makeStyles, tokens } from '@fluentui/react-components'
import { ArrowSyncRegular, WarningRegular } from '@fluentui/react-icons'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BrandMark } from './components/Brand'
import { Layout } from './components/Layout'
import { useSession } from './context/SessionContext'
import { ConnectorsPage } from './pages/ConnectorsPage'
import { GroupsPage } from './pages/GroupsPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RecordPage } from './pages/RecordPage'
import { RecordingPage } from './pages/RecordingPage'
import { SearchPage } from './pages/SearchPage'
import { SettingsPage } from './pages/SettingsPage'
import { SetupPage } from './pages/SetupPage'

const useStyles = makeStyles({
  splash: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: '14px',
    minHeight: '100vh',
    color: tokens.colorNeutralForeground3,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  splashTitle: {
    fontSize: tokens.fontSizeBase300,
  },
  errorCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: '12px',
    maxWidth: '420px',
    padding: '32px',
    textAlign: 'center',
  },
  errorIcon: {
    fontSize: '30px',
    color: tokens.colorStatusWarningForeground1,
  },
  errorTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase500,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  errorText: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
})

export default function App() {
  const styles = useStyles()
  const { session, loading, error, refresh } = useSession()
  const location = useLocation()

  if (loading) {
    return (
      <div className={styles.splash}>
        <BrandMark large />
        <Text className={styles.splashTitle}>正在打开声音档案…</Text>
        <FluentSpinner size="extra-small" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className={styles.splash}>
        <div className={styles.errorCard}>
          <WarningRegular className={styles.errorIcon} />
          <h1 className={styles.errorTitle}>无法连接声笺</h1>
          <p className={styles.errorText}>{error || '请确认后端服务已启动。'}</p>
          <Button
            appearance="primary"
            icon={<ArrowSyncRegular />}
            onClick={() => void refresh()}
          >
            重试
          </Button>
        </div>
      </div>
    )
  }

  const path = location.pathname

  if (session.needsSetup) {
    return path === '/setup' ? <SetupPage /> : <Navigate to="/setup" replace />
  }
  if (path === '/setup') return <Navigate to="/" replace />
  if (!session.authenticated && session.privacyMode === 'private' && path !== '/login') {
    return <Navigate to="/login" replace state={{ from: path }} />
  }
  if (session.authenticated && path === '/login') return <Navigate to="/" replace />

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="record" element={<RecordPage />} />
        <Route path="recordings/:id" element={<RecordingPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="groups" element={<GroupsPage />} />
        <Route path="connectors" element={<ConnectorsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
