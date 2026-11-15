import { useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { BackButton } from './back-button'

export type MorePanelPage =
  | 'closed'
  | 'menu'
  | 'waypoints'
  | 'waypoint-details'
  | 'placing'
  | 'community-submission'
  | 'community-placing'
  | 'creating'
  | 'editing-waypoint'
  | 'settings'
  | 'release-notes'

interface MorePanelSurfaceProps {
  readonly page: MorePanelPage
  readonly title: string
  readonly backButtonLabel?: string
  readonly scrollResetKey?: string | null
  readonly statusMessage: string | null
  readonly statusRevision: number
  /** A short action attached to the status popup, such as Undo for the message it announces. */
  readonly statusAction?: ReactNode
  readonly headerAction?: ReactNode
  readonly initialFocusRef: Ref<HTMLButtonElement>
  readonly onClose: () => void
  readonly children: ReactNode
}

export function MorePanelSurface({
  page,
  title,
  backButtonLabel = 'Back to previous view',
  scrollResetKey,
  statusMessage,
  statusRevision,
  statusAction,
  headerAction,
  initialFocusRef,
  onClose,
  children,
}: MorePanelSurfaceProps) {
  const isMenu = page === 'menu'
  const contentScrollRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    contentScrollRef.current?.scrollTo?.({ top: 0, behavior: 'instant' })
  }, [page, scrollResetKey])

  return (
    <div className={`more-panel-body${isMenu ? ' more-panel-body-menu' : ''}`}>
      {/* The message is the live region; the action sits beside it rather than inside it, so the
          announcement is the sentence alone and never the button's label. */}
      {statusMessage && <div className="more-panel-status-row">
        <p
          key={statusRevision}
          className="more-panel-status"
          role="status"
          aria-live="polite"
        >{statusMessage}</p>
        {statusAction}
      </div>}
      <header className="more-panel-header">
        <BackButton
          mode="header"
          label={backButtonLabel}
          title={backButtonLabel === 'Back to previous view' ? 'Back' : backButtonLabel}
          ref={initialFocusRef}
          onClick={onClose}
        />
        <h2 id="more-panel-heading">{title}</h2>
        {headerAction}
      </header>
      <div className="more-panel-content-scroll" id="more-panel-scroll" ref={contentScrollRef}>
        {children}
      </div>
    </div>
  )
}
