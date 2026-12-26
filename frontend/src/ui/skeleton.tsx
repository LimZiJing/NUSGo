import type { HTMLAttributes } from 'react'

export type SkeletonVariant = 'stop' | 'result' | 'route' | 'category'

interface SkeletonRowsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Number of placeholder rows to draw. */
  readonly count?: number
  readonly variant?: SkeletonVariant
}

function SkeletonRow({ variant }: { readonly variant: SkeletonVariant }) {
  return (
    <span className={`recipe-card ui-skeleton-row ui-skeleton-row--${variant}`}>
      {variant === 'result' && <span className="ui-skeleton-bone ui-skeleton-tile ui-skeleton-tile--result" />}
      {variant === 'category' && <span className="ui-skeleton-bone ui-skeleton-tile ui-skeleton-tile--category" />}
      {variant === 'route' && <span className="ui-skeleton-bone ui-skeleton-node" />}
      <span className="ui-skeleton-copy">
        <span className="ui-skeleton-bone ui-skeleton-title" />
        <span className="ui-skeleton-bone ui-skeleton-detail" />
      </span>
      {variant === 'stop' && <span className="ui-skeleton-bone ui-skeleton-trailing" />}
      {variant === 'category' && <span className="ui-skeleton-bone ui-skeleton-switch" />}
    </span>
  )
}

/**
 * Decorative loading placeholders. The surrounding screen keeps its live status text
 * separately so assistive tech still hears what is loading; the skeleton itself stays hidden.
 */
export function SkeletonRows({
  count = 4,
  variant = 'result',
  className,
  ...props
}: SkeletonRowsProps) {
  const rows = Array.from({ length: Math.max(0, count) }, (_, index) => index)
  const classes = ['ui-skeleton-list', `ui-skeleton-list--${variant}`, className]
    .filter(Boolean)
    .join(' ')

  return (
    <div {...props} className={classes} aria-hidden="true">
      {variant === 'route' && (
        <div className="ui-skeleton-chip-row">
          {Array.from({ length: 5 }, (_, index) => (
            <span key={index} className="ui-skeleton-bone ui-skeleton-chip" />
          ))}
        </div>
      )}
      {variant === 'route' ? (
        <div className="recipe-card ui-skeleton-route-card">
          {rows.map((index) => <SkeletonRow key={index} variant="route" />)}
        </div>
      ) : rows.map((index) => <SkeletonRow key={index} variant={variant} />)}
    </div>
  )
}
