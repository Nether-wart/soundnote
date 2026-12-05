import { AudioLines, ChevronRight, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Group, RecordingSummary } from '../types'
import { formatClock, formatDateShort, formatTimeOfDay, relativeDateLabel } from '../lib/format'
import { StatusBadge } from './StatusBadge'

export function GroupChip({ group, small = false }: { group: Group; small?: boolean }) {
  return (
    <span
      className={`group-chip ${small ? 'group-chip--small' : ''}`}
      style={{ color: group.color, borderColor: `${group.color}55`, background: `${group.color}12` }}
    >
      <span className="group-chip__dot" style={{ background: group.color }} />
      {group.name}
    </span>
  )
}

export function RecordingCard({
  recording,
  showDate = false,
  index = 0,
}: {
  recording: RecordingSummary
  showDate?: boolean
  index?: number
}) {
  const preview = recording.preview[0]?.text || ''
  return (
    <Link
      to={`/recordings/${recording.id}`}
      className="recording-card"
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
    >
      <div className="recording-card__time">
        <strong>{formatTimeOfDay(recording.recordedAt)}</strong>
        <span>{showDate ? formatDateShort(recording.recordedDate) : formatClock(recording.durationMs)}</span>
      </div>

      <div className="recording-card__body">
        <div className="recording-card__title-row">
          <h3>{recording.title}</h3>
          <StatusBadge status={recording.status} compact />
        </div>
        <div className="recording-card__meta">
          {showDate && <span className="recording-card__date">{relativeDateLabel(recording.recordedDate)}</span>}
          <span>
            <Clock3 size={13} /> {formatClock(recording.durationMs)}
          </span>
          {recording.segmentCount > 0 && (
            <span>
              <AudioLines size={13} /> {recording.segmentCount} 句
            </span>
          )}
          {recording.groups.slice(0, 2).map(group => (
            <GroupChip key={group.id} group={group} small />
          ))}
          {recording.groups.length > 2 && <span className="recording-card__more">+{recording.groups.length - 2}</span>}
        </div>
        {preview ? (
          <p className="recording-card__preview">{preview}</p>
        ) : (
          <p className="recording-card__preview recording-card__preview--empty">
            {recording.status === 'failed' ? recording.error || '转写失败' : '还没有转写文字'}
          </p>
        )}
      </div>

      <span className="recording-card__arrow">
        <ChevronRight size={18} />
      </span>
    </Link>
  )
}
