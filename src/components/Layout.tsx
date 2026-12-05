import {
  CalendarDays,
  Home,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useLibrary } from '../context/LibraryContext'
import { useSession } from '../context/SessionContext'
import { useToast } from '../context/ToastContext'
import { formatDateLong, initials, privacyLabel, todayKey } from '../lib/format'
import type { Group } from '../types'
import { Modal } from './Modal'
import { Spinner } from './Feedback'
import { BrandMark } from './Brand'

const GROUP_COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#6d597a', '#457b9d', '#f4a261', '#84a98c', '#bc6c25']

const NAV_ITEMS = [
  { to: '/', label: '声音档案', icon: Home, end: true },
  { to: '/record', label: '录制声音', icon: Mic },
  { to: '/search', label: '全文搜索', icon: Search },
  { to: '/connectors', label: '连接器', icon: SlidersHorizontal },
  { to: '/settings', label: '设置', icon: Settings },
]

export function Layout() {
  const { session, logout } = useSession()
  const { groups, refreshGroups } = useLibrary()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [groupModal, setGroupModal] = useState(false)
  const [topSearch, setTopSearch] = useState('')

  const activeGroup = params.get('group')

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
          <Link to="/" className="brand" aria-label="声笺首页">
            <BrandMark />
            <span className="brand__text">
              <strong>声笺</strong>
              <small>SOUNDNOTE</small>
            </span>
          </Link>
          <button className="icon-button sidebar__close" onClick={() => setMobileOpen(false)} aria-label="关闭菜单">
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="主导航">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar__groups">
          <div className="sidebar__section-title">
            <span>分组</span>
            {session?.canWrite && (
              <button className="icon-button icon-button--tiny" onClick={() => setGroupModal(true)} aria-label="新建分组">
                <Plus size={15} />
              </button>
            )}
          </div>
          <div className="group-nav">
            {groups.length === 0 && <p className="group-nav__empty">还没有分组，录音时可以创建。</p>}
            {groups.map(group => (
              <Link
                key={group.id}
                to={`/?group=${group.id}`}
                className={`group-nav__item ${activeGroup === group.id && location.pathname === '/' ? 'group-nav__item--active' : ''}`}
              >
                <span className="group-nav__dot" style={{ background: group.color }} />
                <span className="group-nav__name">{group.name}</span>
                <span className="group-nav__count">{group.recordingCount}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="sidebar__footer">
          {session?.authenticated && session.user ? (
            <div className="user-card">
              <span className="avatar">{initials(session.user.username)}</span>
              <span className="user-card__info">
                <strong>{session.user.username}</strong>
                <Link to="/settings" className="user-card__privacy">
                  <ShieldCheck size={12} />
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
            <Menu size={21} />
          </button>
          <div className="topbar__date">
            <CalendarDays size={16} />
            <span>{formatDateLong(todayKey())}</span>
          </div>
          <form className="topbar__search" onSubmit={submitSearch} role="search">
            <Search size={17} />
            <input
              value={topSearch}
              onChange={event => setTopSearch(event.target.value)}
              placeholder="搜索标题或转写内容…"
              aria-label="搜索"
            />
            <kbd>Enter</kbd>
          </form>
          {session?.canWrite ? (
            <Link to="/record" className="button button--primary topbar__record">
              <Mic size={16} />
              <span>录音</span>
            </Link>
          ) : (
            <Link to="/login" className="button button--ghost topbar__record">
              <LogIn size={16} />
              <span>登录</span>
            </Link>
          )}
        </header>

        {isPublicVisitor && (
          <div className={`public-banner ${session?.privacyMode === 'public' ? 'public-banner--write' : ''}`}>
            <ShieldCheck size={16} />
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

      {groupModal && (
        <GroupModal
          onClose={() => setGroupModal(false)}
          onCreated={async () => {
            await refreshGroups()
            setGroupModal(false)
            toast('分组已创建')
          }}
        />
      )}
    </div>
  )
}

function GroupModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(GROUP_COLORS[0])
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    try {
      await api.post<Group>('/api/groups', { name: name.trim(), color })
      await onCreated()
    } catch (error) {
      toast(error instanceof Error ? error.message : '创建分组失败', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title="新建分组"
      subtitle="用颜色和名字整理你的声音档案。"
      onClose={onClose}
      size="small"
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={loading}>
            取消
          </button>
          <button type="submit" form="group-form" className="button button--primary" disabled={loading || !name.trim()}>
            {loading ? <Spinner size={16} /> : <Plus size={16} />}
            创建分组
          </button>
        </>
      }
    >
      <form id="group-form" onSubmit={submit} className="stack">
        <label className="field">
          <span>分组名称</span>
          <input
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="例如：课堂、灵感、会议"
            maxLength={40}
            autoFocus
          />
        </label>
        <div className="field">
          <span>标记颜色</span>
          <div className="color-picker">
            {GROUP_COLORS.map(item => (
              <button
                key={item}
                type="button"
                className={`color-swatch ${color === item ? 'color-swatch--active' : ''}`}
                style={{ background: item }}
                onClick={() => setColor(item)}
                aria-label={`选择颜色 ${item}`}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
