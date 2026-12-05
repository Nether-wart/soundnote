import { AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { Modal } from './Modal'
import { Spinner } from './Feedback'

interface ConfirmModalProps {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => Promise<void> | void
  onClose: () => void
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const [loading, setLoading] = useState(false)

  const handleConfirm = async () => {
    setLoading(true)
    try {
      await onConfirm()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      size="small"
      closeOnBackdrop={!loading}
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`button ${danger ? 'button--danger' : 'button--primary'}`}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? <Spinner size={16} /> : danger ? <AlertTriangle size={16} /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-copy">{message}</p>
    </Modal>
  )
}
