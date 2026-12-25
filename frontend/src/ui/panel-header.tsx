import type { ReactNode, Ref } from 'react'
import { BackButton } from './back-button'
import { joinClassNames } from './class-names'

interface PanelHeaderProps {
  readonly title: string
  readonly headingLevel?: 2 | 3
  readonly headingId?: string
  /** Pass a ref when opening the page moves focus to its title. */
  readonly headingRef?: Ref<HTMLHeadingElement>
  /** Fuller accessible name for the title, such as "University Hall, bus stop". */
  readonly headingLabel?: string
  /** One quiet line under the title. */
  readonly subtitle?: string | null
  /** Accessible name of the back control; without it the header shows the title alone. */
  readonly backLabel?: string
  readonly backTitle?: string
  readonly backRef?: Ref<HTMLButtonElement>
  readonly onBack?: () => void
  /** Trailing control, opposite the back control. */
  readonly action?: ReactNode
  /** Centred row below the title, such as a stop code and its status. */
  readonly meta?: ReactNode
  /** Layout only. */
  readonly className?: string
}

/**
 * The one header for every page inside a panel: a round back control, a centred title and an
 * optional trailing action. It stays at the top while the page scrolls below it.
 */
export function PanelHeader({
  title,
  headingLevel = 2,
  headingId,
  headingRef,
  headingLabel,
  subtitle,
  backLabel,
  backTitle,
  backRef,
  onBack,
  action,
  meta,
  className,
}: PanelHeaderProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'

  return (
    <header className={joinClassNames('panel-header', className)}>
      <div className="panel-header-side">
        {backLabel && onBack && (
          <BackButton label={backLabel} title={backTitle} ref={backRef} onClick={onBack} />
        )}
      </div>
      <div className="panel-header-copy">
        <Heading
          id={headingId}
          className="panel-header-title"
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          aria-label={headingLabel}
        >
          {title}
        </Heading>
        {subtitle && <p className="panel-header-subtitle">{subtitle}</p>}
      </div>
      <div className="panel-header-side panel-header-side--end">{action}</div>
      {meta && <div className="panel-header-meta">{meta}</div>}
    </header>
  )
}
