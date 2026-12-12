import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { ChevronRightRegular, ClockRegular, SoundSourceRegular } from '@fluentui/react-icons'
import { Link } from 'react-router-dom'
import type { RecordingSummary } from '../types'
import { formatClock, formatDateShort, formatTimeOfDay, relativeDateLabel } from '../lib/format'
import { StatusBadge } from './StatusBadge'
import { GroupChip } from './ui'

export { GroupChip } from './ui'

const useStyles = makeStyles({
  card: {
    display: 'grid',
    gridTemplateColumns: '70px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '16px',
    paddingTop: '13px',
    paddingBottom: '13px',
    paddingLeft: '16px',
    paddingRight: '14px',
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorNeutralBackground4,
    border: '1px solid transparent',
    borderRadius: tokens.borderRadiusLarge,
    cursor: 'pointer',
    transitionProperty: 'background-color, border-color, transform',
    transitionDuration: '0.14s',
    animationName: 'soundnote-rise',
    animationDuration: '0.3s',
    animationFillMode: 'both',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground4Hover,
      border: `1px solid ${tokens.colorNeutralStroke1}`,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '2px',
    },
    '@media (max-width: 560px)': {
      gridTemplateColumns: '54px minmax(0, 1fr)',
      columnGap: '12px',
      paddingLeft: '12px',
    },
  },
  time: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: '2px',
    paddingRight: '12px',
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  timeStrong: {
    fontSize: '14px',
    lineHeight: '18px',
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground1,
  },
  timeSub: {
    fontSize: '11px',
    lineHeight: '14px',
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorNeutralForeground3,
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '5px',
    minWidth: 0,
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    minWidth: 0,
  },
  title: {
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: '12px',
    rowGap: '4px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  metaItem: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '4px',
    fontVariantNumeric: 'tabular-nums',
  },
  metaIcon: {
    fontSize: '13px',
    display: 'inline-flex',
  },
  preview: {
    margin: 0,
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
    overflow: 'hidden',
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground2,
  },
  previewEmpty: {
    color: tokens.colorNeutralForeground4,
    fontStyle: 'italic',
  },
  more: {
    fontSize: '10px',
    color: tokens.colorNeutralForeground3,
  },
  arrow: {
    fontSize: '18px',
    color: tokens.colorNeutralForeground4,
    '@media (max-width: 560px)': {
      display: 'none',
    },
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '8px',
  },
  skeleton: {
    display: 'grid',
    gridTemplateColumns: '70px minmax(0, 1fr)',
    columnGap: '16px',
    alignItems: 'center',
    paddingTop: '16px',
    paddingBottom: '16px',
    paddingLeft: '16px',
    paddingRight: '16px',
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: tokens.borderRadiusLarge,
    opacity: '0.55',
  },
  skeletonBar: {
    height: '10px',
    backgroundColor: tokens.colorNeutralStroke1,
    borderRadius: '999px',
  },
})

export function RecordingCard({
  recording,
  showDate = false,
  index = 0,
}: {
  recording: RecordingSummary
  showDate?: boolean
  index?: number
}) {
  const styles = useStyles()
  const preview = recording.preview[0]?.text || ''
  return (
    <Link
      to={`/recordings/${recording.id}`}
      className={styles.card}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
    >
      <div className={styles.time}>
        <strong className={styles.timeStrong}>{formatTimeOfDay(recording.recordedAt)}</strong>
        <span className={styles.timeSub}>
          {showDate ? formatDateShort(recording.recordedDate) : formatClock(recording.durationMs)}
        </span>
      </div>

      <div className={styles.body}>
        <div className={styles.titleRow}>
          <h3 className={styles.title}>{recording.title}</h3>
          <StatusBadge status={recording.status} compact />
        </div>
        <div className={styles.meta}>
          {showDate && <span className={styles.metaItem}>{relativeDateLabel(recording.recordedDate)}</span>}
          <span className={styles.metaItem}>
            <span className={styles.metaIcon}>
              <ClockRegular />
            </span>
            {formatClock(recording.durationMs)}
          </span>
          {recording.segmentCount > 0 && (
            <span className={styles.metaItem}>
              <span className={styles.metaIcon}>
                <SoundSourceRegular />
              </span>
              {recording.segmentCount} 句
            </span>
          )}
          {recording.groups.slice(0, 2).map(group => (
            <GroupChip key={group.id} group={group} small />
          ))}
          {recording.groups.length > 2 && (
            <span className={styles.more}>+{recording.groups.length - 2}</span>
          )}
        </div>
        {preview ? (
          <p className={styles.preview}>{preview}</p>
        ) : (
          <p className={mergeClasses(styles.preview, styles.previewEmpty)}>
            {recording.status === 'failed' ? recording.error || '转写失败' : '还没有转写文字'}
          </p>
        )}
      </div>

      <span className={styles.arrow} aria-hidden="true">
        <ChevronRightRegular />
      </span>
    </Link>
  )
}

export function RecordingListSkeleton({ rows = 4 }: { rows?: number }) {
  const styles = useStyles()
  return (
    <div className={styles.list} aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <div className={styles.skeleton} key={index}>
          <span className={styles.skeletonBar} />
          <span className={styles.skeletonBar} />
        </div>
      ))}
    </div>
  )
}
