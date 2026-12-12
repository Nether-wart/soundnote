import {
  Avatar,
  Button,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  Input,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components'
import {
  DismissRegular,
  FolderRegular,
  HomeRegular,
  MicRegular,
  NavigationRegular,
  OptionsRegular,
  PersonAddRegular,
  SearchRegular,
  SettingsRegular,
  ShieldCheckmarkRegular,
  SignOutRegular,
  WeatherMoonRegular,
  WeatherSunnyRegular,
} from '@fluentui/react-icons'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import { useThemeMode } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { formatDateLong, initials, privacyLabel, todayKey } from '../lib/format'
import { BrandMark } from './Brand'

const NAV_ITEMS = [
  { to: '/', label: '主页', icon: HomeRegular, end: true },
  { to: '/search', label: '搜索', icon: SearchRegular },
  { to: '/record', label: '录音', icon: MicRegular },
  { to: '/groups', label: '分组', icon: FolderRegular },
  { to: '/connectors', label: '连接器', icon: OptionsRegular },
  { to: '/settings', label: '设置', icon: SettingsRegular },
]

const useStyles = makeStyles({
  shell: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: tokens.colorNeutralBackground1,
  },
  sidebar: {
    position: 'fixed',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    display: 'flex',
    flexDirection: 'column',
    width: '240px',
    paddingTop: '18px',
    paddingBottom: '14px',
    paddingLeft: '12px',
    paddingRight: '12px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    overflowY: 'auto',
    '@media (max-width: 900px)': {
      display: 'none',
    },
  },
  sidebarTop: {
    display: 'flex',
    alignItems: 'center',
    paddingTop: '2px',
    paddingBottom: '20px',
    paddingLeft: '8px',
    paddingRight: '8px',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    color: tokens.colorNeutralForeground1,
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '4px',
      borderRadius: tokens.borderRadiusMedium,
    },
  },
  brandText: {
    display: 'flex',
    flexDirection: 'column',
    lineHeight: 1,
  },
  brandName: {
    fontSize: '17px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.03em',
    color: tokens.colorNeutralForeground1,
  },
  brandSub: {
    marginTop: '4px',
    fontSize: '8px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.22em',
    color: tokens.colorNeutralForeground4,
  },
  navLabel: {
    paddingTop: '4px',
    paddingBottom: '8px',
    paddingLeft: '12px',
    fontSize: '10px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.16em',
    color: tokens.colorNeutralForeground4,
    textTransform: 'uppercase',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '3px',
    flexGrow: 1,
  },
  navItem: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    paddingTop: '9px',
    paddingBottom: '9px',
    paddingLeft: '12px',
    paddingRight: '12px',
    fontSize: '13px',
    fontWeight: tokens.fontWeightMedium,
    color: tokens.colorNeutralForeground3,
    borderRadius: tokens.borderRadiusMedium,
    transitionProperty: 'color, background-color',
    transitionDuration: '0.14s',
    ':hover': {
      color: tokens.colorNeutralForeground1,
      backgroundColor: tokens.colorSubtleBackgroundHover,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '1px',
    },
  },
  navIcon: {
    display: 'inline-flex',
    fontSize: '17px',
    opacity: '0.85',
  },
  navItemActive: {
    color: tokens.colorBrandForeground2,
    backgroundColor: tokens.colorBrandBackground2,
    ':hover': {
      color: tokens.colorBrandForeground2,
      backgroundColor: tokens.colorBrandBackground2,
    },
    '::before': {
      content: '""',
      position: 'absolute',
      left: '0',
      top: '8px',
      bottom: '8px',
      width: '2px',
      borderRadius: '2px',
      backgroundColor: tokens.colorBrandBackground,
    },
  },
  footer: {
    marginTop: 'auto',
    paddingTop: '16px',
    display: 'flex',
    flexDirection: 'column',
    rowGap: '12px',
  },
  themeRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: '10px',
    paddingRight: '6px',
  },
  themeLabel: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  userCard: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    padding: '10px',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
  },
  userInfo: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    flexGrow: 1,
  },
  userName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '13px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  privacyLink: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '4px',
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
    ':hover': {
      color: tokens.colorBrandForeground1,
    },
  },
  iconLink: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    fontSize: '16px',
    color: tokens.colorNeutralForeground2,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': {
      color: tokens.colorNeutralForeground1,
      backgroundColor: tokens.colorSubtleBackgroundHover,
    },
  },
  frame: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
    marginLeft: '240px',
    '@media (max-width: 900px)': {
      marginLeft: '0',
    },
  },
  topbar: {
    position: 'sticky',
    top: 0,
    zIndex: 20,
    display: 'flex',
    alignItems: 'center',
    columnGap: '14px',
    paddingTop: '12px',
    paddingBottom: '12px',
    paddingLeft: '24px',
    paddingRight: '24px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    '@media (max-width: 900px)': {
      paddingLeft: '12px',
      paddingRight: '12px',
      columnGap: '8px',
    },
  },
  menuButton: {
    display: 'none',
    '@media (max-width: 900px)': {
      display: 'inline-flex',
    },
  },
  searchForm: {
    flexGrow: 1,
    maxWidth: '560px',
  },
  topbarActions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    marginLeft: 'auto',
  },
  date: {
    display: 'inline-flex',
    alignItems: 'center',
    whiteSpace: 'nowrap',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    '@media (max-width: 1080px)': {
      display: 'none',
    },
  },
  main: {
    flexGrow: 1,
    minWidth: 0,
  },
  banner: {
    marginLeft: '24px',
    marginRight: '24px',
    marginTop: '16px',
    '@media (max-width: 900px)': {
      marginLeft: '12px',
      marginRight: '12px',
    },
  },
  drawerNav: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '3px',
  },
  drawerBrand: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
  },
})

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const styles = useStyles()
  return (
    <nav className={styles.nav} aria-label="主导航">
      {NAV_ITEMS.map(item => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) => mergeClasses(styles.navItem, isActive && styles.navItemActive)}
          >
            <span className={styles.navIcon}>
              <Icon />
            </span>
            <span>{item.label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}

export function Layout() {
  const styles = useStyles()
  const { session, logout } = useSession()
  const { toast } = useToast()
  const { mode, toggleMode } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [topSearch, setTopSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (location.pathname === '/search') setTopSearch(params.get('q') || '')
  }, [location.pathname, params])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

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
  const themeTooltip = mode === 'dark' ? '切换到浅色主题' : '切换到深色主题'

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          <Link to="/" className={styles.brand} aria-label="声笺首页">
            <BrandMark large />
            <span className={styles.brandText}>
              <span className={styles.brandName}>声笺</span>
              <span className={styles.brandSub}>SOUNDNOTE</span>
            </span>
          </Link>
        </div>

        <span className={styles.navLabel}>导航</span>
        <NavLinks />

        <div className={styles.footer}>
          <div className={styles.themeRow}>
            <span className={styles.themeLabel}>{mode === 'dark' ? '深色外观' : '浅色外观'}</span>
            <Tooltip content={themeTooltip} relationship="label">
              <Button
                appearance="subtle"
                size="small"
                aria-label={themeTooltip}
                icon={mode === 'dark' ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
                onClick={toggleMode}
              />
            </Tooltip>
          </div>

          {session?.authenticated && session.user ? (
            <div className={styles.userCard}>
              <Avatar
                name={session.user.username}
                initials={initials(session.user.username)}
                size={32}
                color="colorful"
              />
              <span className={styles.userInfo}>
                <span className={styles.userName}>{session.user.username}</span>
                <Link to="/settings" className={styles.privacyLink}>
                  <ShieldCheckmarkRegular style={{ fontSize: '12px' }} />
                  {privacyLabel(session.privacyMode)}
                </Link>
              </span>
              <Tooltip content="退出登录" relationship="label">
                <Button
                  appearance="subtle"
                  size="small"
                  aria-label="退出登录"
                  icon={<SignOutRegular />}
                  onClick={() => void handleLogout()}
                />
              </Tooltip>
            </div>
          ) : (
            <div className={styles.userCard}>
              <Avatar name="访客" initials="访" size={32} color="neutral" />
              <span className={styles.userInfo}>
                <span className={styles.userName}>访客</span>
                <span className={styles.privacyLink}>{privacyLabel(session?.privacyMode || 'private')}模式</span>
              </span>
              <Tooltip content="登录" relationship="label">
                <Link to="/login" className={styles.iconLink} aria-label="登录">
                  <PersonAddRegular />
                </Link>
              </Tooltip>
            </div>
          )}
        </div>
      </aside>

      <Drawer
        type="overlay"
        position="start"
        open={mobileOpen}
        onOpenChange={(_event, data) => setMobileOpen(data.open)}
      >
        <DrawerHeader>
          <DrawerHeaderTitle
            action={
              <Button
                appearance="subtle"
                aria-label="关闭菜单"
                icon={<DismissRegular />}
                onClick={() => setMobileOpen(false)}
              />
            }
          >
            <span className={styles.drawerBrand}>
              <BrandMark />
              声笺
            </span>
          </DrawerHeaderTitle>
        </DrawerHeader>
        <DrawerBody>
          <div className={styles.drawerNav}>
            <NavLinks onNavigate={() => setMobileOpen(false)} />
          </div>
        </DrawerBody>
      </Drawer>

      <div className={styles.frame}>
        <header className={styles.topbar}>
          <Button
            className={styles.menuButton}
            appearance="subtle"
            aria-label="打开菜单"
            icon={<NavigationRegular />}
            onClick={() => setMobileOpen(true)}
          />

          <form className={styles.searchForm} onSubmit={submitSearch} role="search">
            <Input
              ref={searchRef}
              value={topSearch}
              onChange={event => setTopSearch(event.target.value)}
              placeholder="搜索标题、转写内容或分组…（Ctrl+K）"
              aria-label="全局搜索"
              contentBefore={<SearchRegular />}
              appearance="filled-darker"
              style={{ width: '100%' }}
            />
          </form>

          <div className={styles.topbarActions}>
            <span className={styles.date}>{formatDateLong(todayKey())}</span>
            <Tooltip content={themeTooltip} relationship="label">
              <Button
                appearance="subtle"
                aria-label={themeTooltip}
                icon={mode === 'dark' ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
                onClick={toggleMode}
                className={styles.menuButton}
              />
            </Tooltip>
            {session?.canWrite ? (
              <Button appearance="primary" icon={<MicRegular />} onClick={() => navigate('/record')}>
                录音
              </Button>
            ) : session?.authenticated ? null : (
              <Button appearance="secondary" icon={<PersonAddRegular />} onClick={() => navigate('/login')}>
                登录
              </Button>
            )}
          </div>
        </header>

        {isPublicVisitor && (
          <MessageBar
            intent={session?.privacyMode === 'public' ? 'warning' : 'info'}
            className={styles.banner}
          >
            <MessageBarBody>
              {session?.privacyMode === 'public'
                ? '公开模式：任何访问者都拥有完整读写权限。'
                : '公开只读模式：你可以浏览、播放和搜索；登录后才能编辑。'}
            </MessageBarBody>
            <MessageBarActions>
              <Button appearance="transparent" size="small" onClick={() => navigate('/login')}>
                登录
              </Button>
            </MessageBarActions>
          </MessageBar>
        )}

        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
