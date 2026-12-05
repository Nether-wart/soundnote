import { LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function Spinner({ size = 18, className = '' }: { size?: number; className?: string }) {
  return <LoaderCircle size={size} className={`spin ${className}`.trim()} aria-hidden="true" />
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon">
        <Icon size={24} />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  )
}
