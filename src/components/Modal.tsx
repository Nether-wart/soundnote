import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components'
import { DismissRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'

interface ModalProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'small' | 'medium' | 'large'
  closeOnBackdrop?: boolean
}

const useStyles = makeStyles({
  surface: {
    width: 'calc(100vw - 32px)',
    maxWidth: '580px',
    maxHeight: 'calc(100vh - 40px)',
    backgroundColor: tokens.colorNeutralBackground3,
    ...{ boxShadow: tokens.shadow64 },
  },
  surfaceSmall: { maxWidth: '440px' },
  surfaceLarge: { maxWidth: '780px' },
  titleBlock: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '3px',
    minWidth: 0,
  },
  subtitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    fontWeight: tokens.fontWeightRegular,
    color: tokens.colorNeutralForeground3,
  },
  content: {
    paddingTop: '4px',
  },
})

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = 'medium',
  closeOnBackdrop = true,
}: ModalProps) {
  const styles = useStyles()

  return (
    <Dialog
      open
      modalType="modal"
      onOpenChange={(_event, data) => {
        // Dialog stays mounted while the parent renders it; only honour the
        // close request when backdrop dismissal is allowed.
        if (data.open) return
        if (closeOnBackdrop) onClose()
      }}
    >
      <DialogSurface
        className={mergeClasses(
          styles.surface,
          size === 'small' && styles.surfaceSmall,
          size === 'large' && styles.surfaceLarge,
        )}
      >
        <DialogBody>
          <DialogTitle
            action={
              <Button
                appearance="subtle"
                aria-label="关闭"
                icon={<DismissRegular />}
                onClick={onClose}
              />
            }
          >
            <span className={styles.titleBlock}>
              {title}
              {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
            </span>
          </DialogTitle>
          <DialogContent className={styles.content}>{children}</DialogContent>
          {footer && <DialogActions>{footer}</DialogActions>}
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
