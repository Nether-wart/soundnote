import { Badge, makeStyles, tokens } from '@fluentui/react-components'
import {
  CheckmarkCircleRegular,
  CircleRegular,
  ClockRegular,
  ErrorCircleRegular,
} from '@fluentui/react-icons'
import type { RecordingStatus } from '../types'
import { statusLabel } from '../lib/format'
import { Spinner } from './ui'

const useStyles = makeStyles({
  idle: {
    color: tokens.colorNeutralForeground3,
  },
})

const META: Record<RecordingStatus, { color: 'subtle' | 'informative' | 'brand' | 'success' | 'danger' }> = {
  untranscribed: { color: 'subtle' },
  queued: { color: 'informative' },
  processing: { color: 'brand' },
  completed: { color: 'success' },
  failed: { color: 'danger' },
}

export function StatusBadge({
  status,
  compact = false,
}: {
  status: RecordingStatus
  compact?: boolean
}) {
  const styles = useStyles()
  const meta = META[status] || META.untranscribed
  const icon =
    status === 'processing' || status === 'queued' ? (
      <Spinner size={12} />
    ) : status === 'completed' ? (
      <CheckmarkCircleRegular />
    ) : status === 'failed' ? (
      <ErrorCircleRegular />
    ) : status === 'untranscribed' ? (
      <CircleRegular />
    ) : (
      <ClockRegular />
    )

  return (
    <Badge
      appearance="tint"
      color={meta.color}
      size="small"
      icon={icon}
      className={status === 'untranscribed' ? styles.idle : undefined}
    >
      {compact ? undefined : statusLabel(status)}
    </Badge>
  )
}
