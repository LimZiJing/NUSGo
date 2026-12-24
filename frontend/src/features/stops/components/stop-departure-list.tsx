import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { ShuttleLoadLevel } from '@nusgo/shared'
import { StatusIcon, type StatusIconTone } from '../../../ui/status-icon'
import { ClockIcon, CloudOffIcon, MoonIcon, RefreshIcon } from '../../../ui/icons'
import { PublicServiceChip, RouteChip } from '../../../ui/route-chip'
import type {
  PublicServiceTiming,
  StopDeparture,
  StopScheduledDeparture,
} from '../data/stop-timing-data'
import { ReachableFavouriteStops } from './reachable-favourite-stops'

function timingAccessibleLabel(timing: string): string {
  if (timing === 'Arr') return 'Arriving now'
  if (timing === 'Left') return 'Bus has left'
  const minutes = /^(\d+)(?:m|′| min)$/.exec(timing)?.[1]
  return minutes === undefined ? timing : `${minutes} ${minutes === '1' ? 'minute' : 'minutes'}`
}

function departureStatusAccessibleLabel(message: string): string {
  const minutes = /^First bus in (\d+)(?:m|′| min)$/.exec(message)?.[1]
  return minutes === undefined
    ? message
    : `First bus in ${minutes} ${minutes === '1' ? 'minute' : 'minutes'}`
}

function arrivalAccessibleLabel(timing: string, load: ShuttleLoadLevel): string {
  const timingLabel = timingAccessibleLabel(timing)
  const arrivalLabel = timing === 'Arr' || timing === 'Left' || timing === '-'
    ? timingLabel
    : `Arrives in ${timingLabel}`

  return load === 'unknown'
    ? `${arrivalLabel}. Crowding estimate unavailable.`
    : `${arrivalLabel}. Estimated crowding: ${load}.`
}

function AccessibleTiming({ visual, spoken }: { readonly visual: ReactNode; readonly spoken: string }) {
  if (typeof visual === 'string' && visual === spoken) return visual
  return (
    <>
      <span aria-hidden="true">{visual}</span>
      <span className="visually-hidden">{spoken}</span>
    </>
  )
}

function formatTimingVisual(timing: string): ReactNode {
  const minutes = /^(\d+) min$/.exec(timing)
  if (!minutes) return timing

  return (
    <span className="stop-departure-time-min">
      <span>{minutes[1]}</span>
      <span>min</span>
    </span>
  )
}

const ARRIVAL_TIMING_TICK_MS = 200

function canTickTiming(previous: string, next: string): boolean {
  // '-' is an empty/unavailable slot; stale and expired rows are not rendered as timings at all.
  return previous !== next && previous !== '-' && next !== '-'
}

function DepartureTiming({
  timing,
  arrivalLoad,
}: {
  readonly timing: string
  readonly arrivalLoad?: ShuttleLoadLevel
}) {
  const previousTimingRef = useRef(timing)
  const tokenRef = useRef(0)
  const [animationToken, setAnimationToken] = useState(0)
  const [outgoing, setOutgoing] = useState<string | null>(null)

  useLayoutEffect(() => {
    const previous = previousTimingRef.current
    previousTimingRef.current = timing
    if (!canTickTiming(previous, timing)) {
      setOutgoing(null)
      return
    }
    tokenRef.current += 1
    setAnimationToken(tokenRef.current)
    setOutgoing(previous)
    const timer = window.setTimeout(() => setOutgoing(null), ARRIVAL_TIMING_TICK_MS)
    return () => window.clearTimeout(timer)
  }, [timing])

  const spoken = arrivalLoad
    ? arrivalAccessibleLabel(timing, arrivalLoad)
    : timingAccessibleLabel(timing)
  const visual = formatTimingVisual(timing)

  if (typeof visual === 'string' && visual === spoken && outgoing === null) return visual

  return (
    <>
      <span className="stop-departure-time-value">
        {outgoing !== null && (
          <span
            key={`out-${animationToken}`}
            className="stop-departure-time-tick stop-departure-time-tick-out"
            aria-hidden="true"
          >
            {formatTimingVisual(outgoing)}
          </span>
        )}
        <span
          key={`in-${animationToken}`}
          className={animationToken > 0 ? 'stop-departure-time-tick stop-departure-time-tick-in' : undefined}
          aria-hidden="true"
        >
          {visual}
        </span>
      </span>
      <span className="visually-hidden">{spoken}</span>
    </>
  )
}

function DepartureTimes({
  timings,
  load,
  loads,
}: {
  readonly timings: readonly [string, string, string]
  readonly load?: ShuttleLoadLevel
  readonly loads?: readonly [ShuttleLoadLevel, ShuttleLoadLevel, ShuttleLoadLevel]
}) {
  return (
    <span className="stop-departure-times">
      {timings.map((timing, index) => {
        const arrivalLoad = timing === '-'
          ? undefined
          : loads?.[index] ?? (index === 0 ? load : undefined)

        return (
          <span
            key={index}
            className="stop-departure-time"
            data-timing-state={timing === 'Arr' || timing === 'Left' ? timing : undefined}
            data-load-level={arrivalLoad}
          >
            <DepartureTiming timing={timing} arrivalLoad={arrivalLoad} />
          </span>
        )
      })}
    </span>
  )
}

function publicTimingPresentation(status: PublicServiceTiming['status']): {
  readonly icon: ReactNode
  readonly label: string
  /** Short words beside the icon; a phone has no hover to explain an icon alone. */
  readonly visible: string
  readonly tone: StatusIconTone
} {
  switch (status) {
    case 'not-in-operation':
      return { icon: <MoonIcon size={16} />, label: 'Not in operation', visible: 'Not running', tone: 'muted' }
    case 'provider-error':
      return { icon: <CloudOffIcon size={16} />, label: 'Live timing unavailable', visible: 'Unavailable', tone: 'warning' }
    case 'no-estimate':
      return { icon: <ClockIcon size={16} />, label: 'No estimate available', visible: 'No estimate', tone: 'muted' }
    case 'loading':
      return {
        icon: <RefreshIcon className="status-spinner" size={16} />,
        label: 'Updating arrival times',
        visible: 'Updating…',
        tone: 'muted',
      }
    default:
      return { icon: <CloudOffIcon size={16} />, label: 'No live timing', visible: 'Unavailable', tone: 'muted' }
  }
}

const ARRIVAL_STATUS: Readonly<Record<string, {
  readonly icon: ReactNode
  readonly label: string
  readonly visible?: string
  readonly tone?: StatusIconTone
}>> = {
  'Updating…': {
    icon: <RefreshIcon className="status-spinner" size={16} />,
    label: 'Updating arrival times',
  },
  'Live times unavailable': {
    icon: <CloudOffIcon size={16} />,
    label: 'Live times unavailable',
    tone: 'warning',
  },
  'No buses due soon': {
    icon: <ClockIcon size={16} />,
    label: 'No buses due soon',
    visible: 'No buses due soon',
  },
  'No bus timings available.': {
    icon: <CloudOffIcon size={16} />,
    label: 'No bus timings available.',
    visible: 'No timings',
  },
}

/**
 * Arrival status lines stay icon-led: a spinner while updating, a muted glyph for empty or
 * unavailable data, with the full phrase kept in the live region for assistive tech.
 */
export function ArrivalStatusLine({
  message,
  className,
}: {
  readonly message: string
  readonly className?: string
}) {
  const presentation = ARRIVAL_STATUS[message]
  if (!presentation) {
    return <p className={className} role="status">{message}</p>
  }
  return (
    <p className={['status-line', className].filter(Boolean).join(' ')} role="status">
      <span
        className={`status-icon${presentation.tone ? ` status-icon--${presentation.tone}` : ''}`}
        aria-hidden="true"
      >
        {presentation.icon}
      </span>
      {presentation.visible && <span className="status-line-label" aria-hidden="true">{presentation.visible}</span>}
      <span className="visually-hidden">{presentation.label}</span>
    </p>
  )
}

function PublicTimingStatus({ status }: { readonly status: PublicServiceTiming['status'] }) {
  const { visible, ...icon } = publicTimingPresentation(status)
  return (
    <span className="stop-public-status">
      <StatusIcon {...icon} />
      <span aria-hidden="true">{visible}</span>
    </span>
  )
}

export function StopDepartureList({
  departures,
  scheduledDepartures = [],
  noLiveData = false,
  liveArrivalMessage = null,
  publicServices,
  onSelectRoute,
}: {
  readonly departures: readonly StopDeparture[]
  readonly scheduledDepartures?: readonly StopScheduledDeparture[]
  readonly noLiveData?: boolean
  readonly liveArrivalMessage?: string | null
  readonly publicServices: readonly PublicServiceTiming[]
  readonly onSelectRoute: (routeId: string) => void
}) {
  const visiblePublicServices = noLiveData
    ? publicServices.filter(({ timings, startMessage }) => timings !== null || startMessage !== undefined)
    : publicServices
  if (departures.length === 0 && scheduledDepartures.length === 0 && visiblePublicServices.length === 0) {
    if (noLiveData) return null
    return (
      <ArrivalStatusLine
        message={liveArrivalMessage ?? 'No bus timings available.'}
        className="stop-departure-list-empty"
      />
    )
  }

  return (
    <>
      {!noLiveData && liveArrivalMessage && (
        <ArrivalStatusLine message={liveArrivalMessage} className="stop-live-arrival-message" />
      )}
      <ul className="stop-departure-list" aria-label="Bus timings">
        {departures.map((departure) => (
          <li key={departure.routeId} className="stop-departure-row">
            <RouteChip
              routeId={departure.routeId}
              routeColor={departure.routeColor}
              ariaLabel={`View ${departure.routeId} route details`}
              title={departure.routeName}
              active
              size="compact"
              onClick={() => onSelectRoute(departure.routeId)}
            />
            <ReachableFavouriteStops stops={departure.reachableFavouriteStops ?? []} />
            <DepartureTimes timings={departure.timings} load={departure.load} loads={departure.loads} />
          </li>
        ))}
        {scheduledDepartures.map(({ routeId, routeName, routeColor, message }) => (
          <li key={`scheduled-${routeId}`} className="stop-departure-row">
            <RouteChip
              routeId={routeId}
              routeColor={routeColor}
              ariaLabel={`View ${routeId} route details`}
              title={routeName}
              active
              size="compact"
              onClick={() => onSelectRoute(routeId)}
            />
            <span className="stop-departure-status">
              <AccessibleTiming visual={message} spoken={departureStatusAccessibleLabel(message)} />
            </span>
          </li>
        ))}
        {visiblePublicServices.map(({ serviceNumber, timings, status, startMessage }) => (
          <li key={`public-${serviceNumber}`} className="stop-departure-row">
            <PublicServiceChip serviceNumber={serviceNumber} size="compact" />
            {timings ? <DepartureTimes timings={timings} /> : (
              <span className="stop-departure-status">
                {startMessage ?? <PublicTimingStatus status={status} />}
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
