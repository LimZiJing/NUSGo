import type { Ref } from 'react'
import { IconButton } from './button'
import { ChevronLeftIcon } from './icons'

interface BackButtonProps {
  readonly label: string
  readonly title?: string
  readonly onClick: () => void
  readonly ref?: Ref<HTMLButtonElement>
}

/**
 * Back is a universal navigation action: one neutral 44px round control with a
 * context-specific accessible name everywhere. `PanelHeader` places it.
 */
export function BackButton({ label, title, onClick, ref }: BackButtonProps) {
  return (
    <IconButton
      className="back-button panel-header-button"
      label={label}
      title={title}
      icon={<ChevronLeftIcon />}
      variant="quiet"
      size="lg"
      ref={ref}
      onClick={onClick}
    />
  )
}
