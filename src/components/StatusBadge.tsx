import { AlertCircle, CheckCircle2, CircleDashed, Clock3 } from 'lucide-react'
import type { RecordingStatus } from '../types'
import { statusLabel } from '../lib/format'
import { Spinner } from './Feedback'

export function StatusBadge({ status, compact = false }: { status: RecordingStatus; compact?: boolean }) {
  return (
    <span className={`status-badge status-badge--${status} ${compact ? 'status-badge--compact' : ''}`}>
      {status === 'processing' || status === 'queued' ? (
        <Spinner size={12} />
      ) : status === 'completed' ? (
        <CheckCircle2 size={12} />
      ) : status === 'failed' ? (
        <AlertCircle size={12} />
      ) : status === 'untranscribed' ? (
        <CircleDashed size={12} />
      ) : (
        <Clock3 size={12} />
      )}
      {!compact && statusLabel(status)}
    </span>
  )
}
