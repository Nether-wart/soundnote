import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'small' | 'medium' | 'large'
  closeOnBackdrop?: boolean
}

export function Modal({ title, subtitle, onClose, children, footer, size = 'medium', closeOnBackdrop = true }: ModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  // Callbacks are usually inline arrows, so reading them through a ref keeps the
  // effect below from re-running (and stealing focus) on every parent re-render.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  // Captured on first render, i.e. before React applies autoFocus inside the dialog.
  const previousFocusRef = useRef<HTMLElement | null>(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  )

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousFocus = previousFocusRef.current
    document.body.style.overflow = 'hidden'
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', handler)
    // Keep the focus on an autoFocused field instead of pulling it to the close button.
    if (!dialogRef.current?.contains(document.activeElement)) closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handler)
      if (previousFocus && document.contains(previousFocus)) previousFocus.focus()
    }
  }, [])

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose()
      }}
    >
      <section ref={dialogRef} className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header className="modal__header">
          <div>
            <h2 id="modal-title">{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="关闭">
            <X size={19} />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </section>
    </div>,
    document.body,
  )
}
