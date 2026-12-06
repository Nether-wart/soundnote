import {
  CalendarDays,
  Folder,
  Home,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import { formatDateLong, initials, privacyLabel, todayKey } from '../lib/format'
import { BrandMark } from './Brand'

const NAV_ITEMS = [
  { to: '/', label: '主页', icon: Home, end: true },
  { to: '/search', label: '搜索', icon: Search },
  { to: '/record', label: '录音', icon: Mic },
  { to: '/groups', label: '分组', icon: Folder },
  { to: '/connectors', label: '连接器', icon: SlidersHorizontal },
  { to: '/settings', label: '设置', icon: Settings },
]

export function Layout() {
  const { session, logout } = useSession()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [topSearch, setTopSearch] = useState('')

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (location.pathname === '/search') setTopSearch(params.get('q') || '')
  }, [location.pathname, params])

  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileOpen])

  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    const value = topSearch.trim()
    navigate(value ? `/search?q=${encodeURIComponent(value)}` : '/search')
  }

  const handleLogout = async () => {
    try {
      await logout()
      toast('已退出登录', 'info')
      navigate('/')
    } catch (error) {
      toast(error instanceof Error ? error.message : '退出失败', 'error')
    }
  }

  const isPublicVisitor = !session?.authenticated && session?.privacyMode !== 'private'

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar__top">
          <Link to="/" className="brand sidebar__brand" aria-label="声笺首页">
            <BrandMark className="brand__mark--large" />
            <span className="brand__text">
              <strong>声笺</strong>
              <small>SOUNDNOTE</small>
            </span>
          </Link>
          <button className="icon-button sidebar__close" onClick={() => setMobileOpen(false)} aria-label="关闭菜单">
            <X size={19} />
          </button>
        </div>

        <span className="sidebar__label">导航</span>
        <nav className="sidebar__nav" aria-label="主导航">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar__footer">
          {session?.authenticated && session.user ? (
            <div className="user-card">
              <span className="avatar">{initials(session.user.username)}</span>
              <span className="user-card__info">
                <strong>{session.user.username}</strong>
                <Link to="/settings" className="user-card__privacy">
                  <ShieldCheck size={11} />
                  {privacyLabel(session.privacyMode)}
                </Link>
              </span>
              <button className="icon-button icon-button--tiny" onClick={handleLogout} aria-label="退出登录" title="退出登录">
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <div className="user-card user-card--guest">
              <span className="avatar avatar--guest">访</span>
              <span className="user-card__info">
                <strong>访客</strong>
                <span className="user-card__privacy">{privacyLabel(session?.privacyMode || 'private')}模式</span>
              </span>
              <Link to="/login" className="icon-button icon-button--tiny" aria-label="登录" title="登录">
                <LogIn size={15} />
              </Link>
            </div>
          )}
        </div>
      </aside>

      {mobileOpen && <button className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-label="关闭菜单" />}

      <div className="app-frame">
        <header className="topbar">
          <button className="icon-button topbar__menu" onClick={() => setMobileOpen(true)} aria-label="打开菜单">
            <Menu size={20} />
          </button>

          <form className="topbar__search" onSubmit={submitSearch} role="search">
            <Search size={16} />
            <input
              value={topSearch}
              onChange={event => setTopSearch(event.target.value)}
              placeholder="搜索标题、转写内容或分组…"
              aria-label="全局搜索"
            />
            <kbd>Enter</kbd>
          </form>

          <div className="topbar__actions">
            <span className="topbar__date">
              <CalendarDays size={14} />
              {formatDateLong(todayKey())}
            </span>
            {session?.canWrite ? (
              <Link to="/record" className="button button--primary topbar__record">
                <Mic size={15} />
                <span>录音</span>
              </Link>
            ) : session?.authenticated ? null : (
              <Link to="/login" className="button button--ghost topbar__record">
                <LogIn size={15} />
                <span>登录</span>
              </Link>
            )}
          </div>
        </header>

        {isPublicVisitor && (
          <div className={`public-banner ${session?.privacyMode === 'public' ? 'public-banner--write' : ''}`}>
            <ShieldCheck size={15} />
            {session?.privacyMode === 'public'
              ? '公开模式：任何访问者都拥有完整读写权限。'
              : '公开只读模式：你可以浏览、播放和搜索；登录后才能编辑。'}
            <Link to="/login">登录</Link>
          </div>
        )}

        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
