import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { FluentProvider, makeStyles, tokens } from '@fluentui/react-components'
import App from './App'
import { LibraryProvider } from './context/LibraryContext'
import { SessionProvider } from './context/SessionContext'
import { ThemeModeProvider, useThemeMode } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { soundnoteDarkTheme, soundnoteLightTheme } from './theme'
import './styles/global.css'

const useRootStyles = makeStyles({
  provider: {
    minHeight: '100vh',
    backgroundColor: tokens.colorNeutralBackground1,
  },
})

function Root() {
  const { mode } = useThemeMode()
  const styles = useRootStyles()
  return (
    <FluentProvider theme={mode === 'dark' ? soundnoteDarkTheme : soundnoteLightTheme}>
      <div className={styles.provider}>
        <BrowserRouter>
          <ToastProvider>
            <SessionProvider>
              <LibraryProvider>
                <App />
              </LibraryProvider>
            </SessionProvider>
          </ToastProvider>
        </BrowserRouter>
      </div>
    </FluentProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeModeProvider>
      <Root />
    </ThemeModeProvider>
  </StrictMode>,
)
