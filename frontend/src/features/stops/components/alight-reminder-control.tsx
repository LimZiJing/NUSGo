import { Popover } from '@base-ui/react/popover'
import { useState, type ReactNode } from 'react'
import type { PushReminderLeadTimeSeconds } from '@nusgo/shared/push/reminders'
import { DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS } from '@nusgo/shared/push/reminders'
import { Button } from '../../../ui/button'
import { BellIcon, BellOffIcon, BellRingIcon, ChevronDownIcon } from '../../../ui/icons'
import { RouteChip } from '../../../ui/route-chip'
import type { PushAvailability, PushPermission, ReminderState } from '../../../domain/push/push-notifications'

export interface AlightReminderRoute {
  readonly routeId: string
  readonly routeName: string
  readonly routeColor: string
}

interface AlightReminderControlProps {
  readonly stopId: string
  /** Shuttle routes this stop serves, live or currently outside their service hours. */
  readonly routes: readonly AlightReminderRoute[]
  readonly reminder: ReminderState
  /** Default lead time chosen in Settings → Notifications. */
  readonly leadTimeSeconds?: PushReminderLeadTimeSeconds
}

/** Compact lead-time label; the accessible label spells out the full phrase. */
function describeLeadTime(seconds: PushReminderLeadTimeSeconds): string {
  const minutes = Math.round(seconds / 60)
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

function unavailableStatus(
  availability: PushAvailability,
  permission: PushPermission,
): { label: string; detail: string; icon: ReactNode; showDetail: boolean } | null {
  if (availability === 'needs-home-screen') {
    return {
      label: 'Add to Home Screen',
      detail: 'Safari Share → Add to Home Screen',
      icon: <BellIcon size={18} />,
      showDetail: true,
    }
  }
  if (availability === 'unsupported') {
    return {
      label: 'Reminders unavailable',
      detail: 'Not available in this browser.',
      icon: <BellOffIcon size={18} />,
      showDetail: false,
    }
  }
  if (permission === 'denied') {
    return {
      label: 'Notifications blocked',
      detail: 'Allow notifications in browser settings.',
      icon: <BellOffIcon size={18} />,
      showDetail: false,
    }
  }
  return null
}

/**
 * The "remind me" control on stop details (#503).
 *
 * One bell toggles a reminder for the current route at the lead time chosen in Settings. When the
 * stop serves several routes, a small chevron opens a popover with route chips instead of keeping
 * a select and a lead-time picker on the stop screen.
 */
export function AlightReminderControl({
  stopId,
  routes,
  reminder,
  leadTimeSeconds = DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS,
}: AlightReminderControlProps) {
  // One entry per route: a stop can list the same route as both live and scheduled.
  const options = [...new Map(routes.map((route) => [route.routeId, route])).values()]
  const [selectedRouteId, setSelectedRouteId] = useState(options[0]?.routeId ?? '')
  const [optionsOpen, setOptionsOpen] = useState(false)
  // Keep the chosen route valid when the routes under the control change.
  const routeId = options.some(({ routeId: candidate }) => candidate === selectedRouteId)
    ? selectedRouteId
    : options[0]?.routeId ?? ''
  const selectedRoute = options.find(({ routeId: candidate }) => candidate === routeId)

  const blocked = unavailableStatus(reminder.availability, reminder.permission)
  const watchedRouteId = reminder.watchedRouteId
  const canToggle = blocked === null && (watchedRouteId !== null || options.length > 0)
  const detailId = `stop-reminder-description-${stopId}`
  const effectiveLeadTime = watchedRouteId
    ? reminder.watchedLeadTimeSeconds ?? leadTimeSeconds
    : leadTimeSeconds
  const description = watchedRouteId
    ? `Reminding for route ${watchedRouteId}. One alert, ${describeLeadTime(effectiveLeadTime)} before arrival.`
    : `One alert, ${describeLeadTime(effectiveLeadTime)} before arrival.`

  if (blocked) {
    return (
      <div className="stop-reminder stop-reminder--status">
        <span className="stop-reminder-status-icon" aria-hidden="true">{blocked.icon}</span>
        <div className="stop-reminder-status-copy">
          <p className="stop-reminder-status-label">{blocked.label}</p>
          <p className={blocked.showDetail ? 'stop-reminder-status-detail' : 'visually-hidden'}>
            {blocked.detail}
          </p>
        </div>
        <p className="stop-reminder-error" role="alert">{reminder.errorMessage}</p>
      </div>
    )
  }

  if (!canToggle) return null

  return (
    <div className="stop-reminder">
      <div className="stop-reminder-row">
        <Button
          className="stop-reminder-action"
          label={reminder.busy ? 'Working' : watchedRouteId ? `Reminding · ${watchedRouteId}` : 'Remind me'}
          ariaLabel={watchedRouteId
            ? `Stop reminder for route ${watchedRouteId}`
            : `Remind me before route ${selectedRoute?.routeId ?? routeId} arrives`}
          title={description}
          variant={watchedRouteId ? 'secondary' : 'primary'}
          icon={watchedRouteId ? <BellRingIcon size={16} /> : <BellIcon size={16} />}
          disabled={reminder.busy || (!watchedRouteId && routeId === '')}
          busy={reminder.busy}
          ariaDescribedBy={detailId}
          onClick={watchedRouteId ? reminder.disable : () => reminder.enable(routeId, leadTimeSeconds)}
        />
        {!watchedRouteId && options.length > 1 && (
          <Popover.Root open={optionsOpen} onOpenChange={setOptionsOpen}>
            <Popover.Trigger
              className="button icon-button stop-reminder-options"
              data-variant="secondary"
              data-size="sm"
              aria-label="Choose reminder route"
              title="Choose reminder route"
            >
              <ChevronDownIcon />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner className="stop-reminder-options-positioner" sideOffset={6} collisionPadding={8}>
                <Popover.Popup className="stop-reminder-options-popup" aria-label="Reminder route">
                  <span className="stop-reminder-options-label">Route</span>
                  <div className="stop-reminder-route-chips">
                    {options.map((route) => (
                      <RouteChip
                        key={route.routeId}
                        routeId={route.routeId}
                        routeColor={route.routeColor}
                        ariaLabel={`Remind me for route ${route.routeId}`}
                        title={route.routeName}
                        size="compact"
                        active={route.routeId === routeId}
                        pressed={route.routeId === routeId}
                        onClick={() => {
                          setSelectedRouteId(route.routeId)
                          setOptionsOpen(false)
                        }}
                      />
                    ))}
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        )}
      </div>
      <span id={detailId} className="visually-hidden">{description}</span>
      {/*
        The live region is always mounted and starts empty. A conditionally mounted alert would not
        be announced when it appears, so a failed change could go unnoticed by a screen reader.
      */}
      <p className="stop-reminder-error" role="alert">{reminder.errorMessage}</p>
    </div>
  )
}
