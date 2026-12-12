import { Button, makeStyles, tokens } from '@fluentui/react-components'
import { WarningRegular } from '@fluentui/react-icons'
import { useState } from 'react'
import { Modal } from './Modal'
import { Spinner } from './ui'

const useStyles = makeStyles({
  copy: {
    margin: 0,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase400,
    color: tokens.colorNeutralForeground2,
  },
  dangerButton: {
    backgroundColor: tokens.colorStatusDangerBackground3,
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': {
      backgroundColor: tokens.colorStatusDangerBackground3Hover,
      color: tokens.colorNeutralForegroundOnBrand,
    },
    ':hover:active': {
      backgroundColor: tokens.colorStatusDangerBackground3Pressed,
      color: tokens.colorNeutralForegroundOnBrand,
    },
  },
})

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
  const styles = useStyles()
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
          <Button appearance="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            appearance="primary"
            className={danger ? styles.dangerButton : undefined}
            icon={loading ? <Spinner size={16} /> : danger ? <WarningRegular /> : undefined}
            onClick={() => void handleConfirm()}
            disabled={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className={styles.copy}>{message}</p>
    </Modal>
  )
}
