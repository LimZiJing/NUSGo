import type { ReactNode } from 'react'
import { joinClassNames } from './class-names'

export type StatusIconTone = 'muted' | 'warning' | 'error'

interface StatusIconProps {
  readonly icon: ReactNode
  /** Accessible name and tooltip for the state the icon carries. */
  readonly label: string
  readonly tone?: StatusIconTone
  readonly className?: string
}

/** A compact icon that stands in for a text status, with its meaning kept in the accessible name. */
export function StatusIcon({ icon, label, tone = 'muted', className }: StatusIconProps) {
  return (
    <span
      className={joinClassNames('status-icon', `status-icon--${tone}`, className)}
      role="img"
      aria-label={label}
      title={label}
    >
      {icon}
    </span>
  )
}
