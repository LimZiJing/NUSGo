import type { Ref } from 'react'
import { IconButton } from './button'
import { ArrowLeftIcon } from './icons'

export type BackButtonMode = 'header' | 'inline' | 'label-only'

interface BackButtonProps {
  readonly mode: BackButtonMode
  readonly label: string
  readonly title?: string
  readonly onClick: () => void
  readonly ref?: Ref<HTMLButtonElement>
}

/**
 * Back is a universal action: every mode is the standard 36px icon control with a
 * context-specific accessible name. Header uses the secondary look; inline and
 * label-only entries use the quiet ghost look.
 */
export function BackButton({ mode, label, title, onClick, ref }: BackButtonProps) {
  const isHeader = mode === 'header'
  return (
    <IconButton
      className={isHeader ? undefined : 'back-button-inline'}
      label={label}
      title={title}
      icon={<ArrowLeftIcon />}
      variant={isHeader ? 'secondary' : 'ghost'}
      ref={ref}
      onClick={onClick}
    />
  )
}
