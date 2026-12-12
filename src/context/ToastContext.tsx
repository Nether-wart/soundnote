import {
  Toast,
  ToastBody,
  ToastTitle,
  Toaster,
  useId,
  useToastController,
} from '@fluentui/react-components'
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'

type ToastKind = 'success' | 'error' | 'info'

interface ToastContextValue {
  toast: (message: string, kind?: ToastKind) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const TITLES: Record<ToastKind, string> = {
  success: '已完成',
  error: '出错了',
  info: '提示',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  // Fluent keeps the toast queue for us; the public API stays `toast(message, kind)`.
  const toasterId = useId('soundnote-toaster')
  const { dispatchToast } = useToastController(toasterId)

  const toast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      dispatchToast(
        <Toast>
          <ToastTitle>{TITLES[kind]}</ToastTitle>
          <ToastBody>{message}</ToastBody>
        </Toast>,
        { intent: kind, timeout: 4200 },
      )
    },
    [dispatchToast],
  )

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toaster toasterId={toasterId} position="top-end" pauseOnWindowBlur />
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
