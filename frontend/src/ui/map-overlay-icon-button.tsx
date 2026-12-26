import type { ComponentProps, ReactNode } from 'react'
import { IconButton } from './button'
import { joinClassNames } from './class-names'

export interface MapOverlayIconButtonProps {
  readonly label: string
  readonly title: string
  readonly icon: ReactNode
  readonly onClick: () => void
  readonly className?: string
  readonly expanded?: boolean
  readonly controls?: string
  readonly pressed?: boolean
  readonly busy?: boolean
  readonly ref?: ComponentProps<typeof IconButton>['ref']
}

export function MapOverlayIconButton({
  label,
  title,
  icon,
  onClick,
  className,
  expanded,
  controls,
  pressed,
  busy,
  ref,
}: MapOverlayIconButtonProps) {
  return (
    <IconButton
      className={joinClassNames('map-overlay-button', className)}
      label={label}
      title={title}
      icon={icon}
      size="lg"
      expanded={expanded}
      controls={controls}
      pressed={pressed}
      busy={busy}
      onClick={onClick}
      ref={ref}
    />
  )
}