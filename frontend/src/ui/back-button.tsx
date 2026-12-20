import type { Ref } from 'react'
import { IconButton } from './button'
import { ArrowLeftIcon } from './icons'

interface BackButtonProps {
  readonly label: string
  readonly title?: string
  readonly onClick: () => void
  readonly ref?: Ref<HTMLButtonElement>
}

/**
 * Back is a universal navigation action: one neutral 36px icon control with a
 * context-specific accessible name everywhere. Placement is the caller's layout.
 */
export function BackButton({ label, title, onClick, ref }: BackButtonProps) {
  return (
    <IconButton
      className="back-button"
      label={label}
      title={title}
      icon={<ArrowLeftIcon />}
      variant="quiet"
      ref={ref}
      onClick={onClick}
    />
  )
}
