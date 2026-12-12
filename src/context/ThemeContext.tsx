import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ThemeMode = 'dark' | 'light'

const STORAGE_KEY = 'soundnote:theme'

interface ThemeModeContextValue {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
  toggleMode: () => void
}

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null)

function readInitialMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // Storage can be unavailable (private mode, blocked cookies).
  }
  // The app ships dark by default; only an explicit light preference overrides it.
  return 'dark'
}

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(readInitialMode)

  useEffect(() => {
    document.documentElement.style.colorScheme = mode
    // Keep the browser chrome (address bar on mobile) in sync with the app.
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#1b1c20' : '#ffffff')
    try {
      window.localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // Persisting the preference is best-effort only.
    }
  }, [mode])

  const toggleMode = useCallback(() => {
    setMode(current => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  const value = useMemo(() => ({ mode, setMode, toggleMode }), [mode, toggleMode])

  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>
}

export function useThemeMode() {
  const context = useContext(ThemeModeContext)
  if (!context) throw new Error('useThemeMode must be used inside ThemeModeProvider')
  return context
}
