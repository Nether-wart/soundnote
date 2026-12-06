import { AlertCircle, RotateCw } from 'lucide-react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BrandMark } from './components/Brand'
import { Layout } from './components/Layout'
import { Spinner } from './components/Feedback'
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

export default function App() {
  const { session, loading, error, refresh } = useSession()
  const location = useLocation()

  if (loading) {
    return (
      <div className="splash">
        <BrandMark className="brand__mark--large" />
        <span>正在打开声音档案…</span>
        <Spinner size={18} />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="splash splash--error">
        <AlertCircle size={30} />
        <h1>无法连接声笺</h1>
        <p>{error || '请确认后端服务已启动。'}</p>
        <button className="button button--primary" onClick={() => void refresh()}>
          <RotateCw size={16} />
          重试
        </button>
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
