import type { Ref } from 'react'
import { Button, IconButton } from './button'
import { ArrowLeftIcon } from './icons'

interface BackButtonProps {
  readonly label: string
  readonly title?: string
  /** Shows the destination beside the arrow, such as "Stops" for the label "Back to stops". */
  readonly showDestination?: boolean
  readonly onClick: () => void
  readonly ref?: Ref<HTMLButtonElement>
}

function getDestination(label: string): string {
  const destination = label.replace(/^Back to /, '')
  return destination.charAt(0).toUpperCase() + destination.slice(1)
}

/**
 * Back is a universal navigation action: one neutral 36px control with a
 * context-specific accessible name everywhere. Placement is the caller's layout.
 */
export function BackButton({ label, title, showDestination = false, onClick, ref }: BackButtonProps) {
  if (showDestination) {
    return (
      <Button
        className="back-button"
        label={getDestination(label)}
        ariaLabel={label}
        title={title}
        icon={<ArrowLeftIcon />}
        variant="quiet"
        ref={ref}
        onClick={onClick}
      />
    )
  }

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
