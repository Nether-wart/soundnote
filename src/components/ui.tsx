import {
  MessageBar,
  MessageBarBody,
  Spinner as FluentSpinner,
  makeStyles,
  mergeClasses,
  shorthands,
  tokens,
} from '@fluentui/react-components'
import { ErrorCircleRegular, EyeRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import type { Group } from '../types'

const useStyles = makeStyles({
  page: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '24px',
    width: '100%',
    maxWidth: '1200px',
    marginLeft: 'auto',
    marginRight: 'auto',
    paddingTop: '30px',
    paddingBottom: '64px',
    paddingLeft: '32px',
    paddingRight: '32px',
    '@media (max-width: 720px)': {
      rowGap: '18px',
      paddingTop: '20px',
      paddingBottom: '40px',
      paddingLeft: '16px',
      paddingRight: '16px',
    },
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: '24px',
    rowGap: '16px',
    flexWrap: 'wrap',
  },
  headerText: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '8px',
    minWidth: 0,
  },
  title: {
    margin: 0,
    fontFamily: tokens.fontFamilyBase,
    fontSize: '30px',
    lineHeight: '38px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '-0.01em',
    color: tokens.colorNeutralForeground1,
    '@media (max-width: 720px)': {
      fontSize: '24px',
      lineHeight: '30px',
    },
  },
  description: {
    margin: 0,
    maxWidth: '68ch',
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground3,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    rowGap: '10px',
    flexWrap: 'wrap',
  },
  eyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
    fontSize: '11px',
    lineHeight: '14px',
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: tokens.colorBrandForeground1,
  },
  eyebrowIcon: {
    display: 'inline-flex',
    fontSize: '14px',
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    ...shorthands.borderRadius(tokens.borderRadiusXLarge),
    boxShadow: tokens.shadow4,
    overflow: 'hidden',
  },
  panelHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: '16px',
    rowGap: '12px',
    flexWrap: 'wrap',
    paddingTop: '18px',
    paddingBottom: '14px',
    paddingLeft: '20px',
    paddingRight: '20px',
  },
  panelHeading: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '4px',
    minWidth: 0,
  },
  panelTitle: {
    margin: 0,
    fontSize: '18px',
    lineHeight: '24px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  panelDescription: {
    margin: 0,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    color: tokens.colorNeutralForeground3,
  },
  panelActions: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  panelBody: {
    paddingBottom: '20px',
    paddingLeft: '20px',
    paddingRight: '20px',
    minWidth: 0,
  },
  panelBodyFlush: {
    paddingBottom: '0px',
    paddingLeft: '0px',
    paddingRight: '0px',
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    margin: 0,
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  sectionIcon: {
    display: 'inline-flex',
    color: tokens.colorNeutralForeground3,
    fontSize: '16px',
  },
  sectionHint: {
    marginLeft: 'auto',
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightRegular,
    color: tokens.colorNeutralForeground3,
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    rowGap: '10px',
    paddingTop: '44px',
    paddingBottom: '44px',
    paddingLeft: '20px',
    paddingRight: '20px',
    animationName: 'soundnote-rise',
    animationDuration: '0.35s',
  },
  emptyIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '52px',
    height: '52px',
    fontSize: '24px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    ...shorthands.borderRadius(tokens.borderRadiusCircular),
    marginBottom: '4px',
  },
  emptyTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  emptyText: {
    margin: 0,
    maxWidth: '46ch',
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground3,
  },
  emptyAction: {
    marginTop: '8px',
  },
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '6px',
    maxWidth: '180px',
    paddingTop: '2px',
    paddingBottom: '2px',
    paddingLeft: '8px',
    paddingRight: '8px',
    fontSize: tokens.fontSizeBase100,
    lineHeight: '16px',
    fontWeight: tokens.fontWeightSemibold,
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    ...shorthands.borderRadius(tokens.borderRadiusCircular),
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  chipSmall: {
    fontSize: '10px',
    lineHeight: '14px',
    paddingLeft: '7px',
    paddingRight: '7px',
  },
  chipDot: {
    flexShrink: 0,
    width: '7px',
    height: '7px',
    ...shorthands.borderRadius(tokens.borderRadiusCircular),
  },
  picker: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '8px',
    rowGap: '8px',
  },
  hintBox: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: '6px',
    rowGap: '4px',
    paddingTop: '10px',
    paddingBottom: '10px',
    paddingLeft: '12px',
    paddingRight: '12px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    backgroundColor: tokens.colorNeutralBackground4,
    ...shorthands.borderRadius(tokens.borderRadiusMedium),
  },
})

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  const styles = useStyles()
  return <div className={mergeClasses(styles.page, className)}>{children}</div>
}

export function Eyebrow({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  const styles = useStyles()
  return (
    <span className={styles.eyebrow}>
      {icon && <span className={styles.eyebrowIcon}>{icon}</span>}
      {children}
    </span>
  )
}

export function PageHeader({
  eyebrow,
  eyebrowIcon,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode
  eyebrowIcon?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  const styles = useStyles()
  return (
    <header className={styles.header}>
      <div className={styles.headerText}>
        {eyebrow && <Eyebrow icon={eyebrowIcon}>{eyebrow}</Eyebrow>}
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  const styles = useStyles()
  return <section className={mergeClasses(styles.panel, className)}>{children}</section>
}

export function PanelHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.panelHeader}>
      <div className={styles.panelHeading}>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className={styles.panelTitle}>{title}</h2>
        {description && <p className={styles.panelDescription}>{description}</p>}
      </div>
      {actions && <div className={styles.panelActions}>{actions}</div>}
    </div>
  )
}

export function PanelBody({
  children,
  flush = false,
  className,
}: {
  children: ReactNode
  flush?: boolean
  className?: string
}) {
  const styles = useStyles()
  return (
    <div className={mergeClasses(styles.panelBody, flush && styles.panelBodyFlush, className)}>{children}</div>
  )
}

export function SectionTitle({
  icon,
  children,
  hint,
}: {
  icon?: ReactNode
  children: ReactNode
  hint?: ReactNode
}) {
  const styles = useStyles()
  return (
    <h2 className={styles.sectionTitle}>
      {icon && <span className={styles.sectionIcon}>{icon}</span>}
      {children}
      {hint && <span className={styles.sectionHint}>{hint}</span>}
    </h2>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>{icon}</span>
      <h3 className={styles.emptyTitle}>{title}</h3>
      {description && <p className={styles.emptyText}>{description}</p>}
      {action && <div className={styles.emptyAction}>{action}</div>}
    </div>
  )
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  const mapped = size <= 14 ? 'tiny' : size <= 18 ? 'extra-small' : size <= 24 ? 'small' : 'medium'
  return <FluentSpinner size={mapped} className={className} />
}

export function ReadOnlyNotice({ message }: { message?: string }) {
  return (
    <MessageBar intent="info" icon={<EyeRegular />}>
      <MessageBarBody>
        {message || '当前为公开只读模式，登录后即可录音、转写和编辑。'}
      </MessageBarBody>
    </MessageBar>
  )
}

export function ErrorBar({ message }: { message: ReactNode }) {
  return (
    <MessageBar intent="error" icon={<ErrorCircleRegular />}>
      <MessageBarBody>{message}</MessageBarBody>
    </MessageBar>
  )
}

export function HintBox({ children }: { children: ReactNode }) {
  const styles = useStyles()
  return <div className={styles.hintBox}>{children}</div>
}

export function GroupChip({ group, small = false }: { group: Group; small?: boolean }) {
  const styles = useStyles()
  return (
    <span
      className={mergeClasses(styles.chip, small && styles.chipSmall)}
      style={{
        color: group.color,
        borderColor: `${group.color}66`,
        backgroundColor: `${group.color}14`,
      }}
      title={group.name}
    >
      <span className={styles.chipDot} style={{ backgroundColor: group.color }} />
      {group.name}
    </span>
  )
}

export function GroupPicker({
  groups,
  selected,
  onToggle,
  emptyText = '还没有分组。先新建一个，或保存后再归档。',
}: {
  groups: Pick<Group, 'id' | 'name' | 'color'>[]
  selected: string[]
  onToggle: (id: string) => void
  emptyText?: string
}) {
  const styles = useStyles()
  if (!groups.length) return <HintBox>{emptyText}</HintBox>
  return (
    <div className={styles.picker}>
      {groups.map(group => {
        const active = selected.includes(group.id)
        return (
          <button
            key={group.id}
            type="button"
            onClick={() => onToggle(group.id)}
            aria-pressed={active}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '5px 11px',
              fontSize: '12px',
              fontFamily: tokens.fontFamilyBase,
              cursor: 'pointer',
              color: active ? group.color : tokens.colorNeutralForeground2,
              backgroundColor: active ? `${group.color}18` : tokens.colorNeutralBackground1,
              border: `1px solid ${active ? group.color : tokens.colorNeutralStroke1}`,
              borderRadius: tokens.borderRadiusCircular,
              transitionProperty: 'color, background-color, border-color',
              transitionDuration: '0.14s',
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: group.color,
                flexShrink: 0,
              }}
            />
            {group.name}
          </button>
        )
      })}
    </div>
  )
}
