import { Popover } from '@base-ui/react/popover'
import { useState, type ReactNode } from 'react'
import type { PushReminderLeadTimeSeconds } from '@nusgo/shared/push/reminders'
import { DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS } from '@nusgo/shared/push/reminders'
import { Button } from '../../../ui/button'
import { BellIcon, BellOffIcon, BellRingIcon, TriangleAlertIcon } from '../../../ui/icons'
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
      icon: <BellIcon size={16} />,
      showDetail: true,
    }
  }
  if (availability === 'unsupported') {
    return {
      label: 'Reminders unavailable',
      detail: 'Not available in this browser.',
      icon: <TriangleAlertIcon size={16} />,
      showDetail: false,
    }
  }
  if (permission === 'denied') {
    return {
      label: 'Notifications blocked',
      detail: 'Allow notifications in browser settings.',
      icon: <BellOffIcon size={16} />,
      showDetail: false,
    }
  }
  return null
}

function ReminderError({ message }: { readonly message: string }) {
  return (
    <p className="stop-reminder-error" role="alert">
      {message ? (
        <>
          <TriangleAlertIcon size={16} />
          <span>{message}</span>
        </>
      ) : null}
    </p>
  )
}

/**
 * The "remind me" control on stop details (#503).
 *
 * One bell toggles a reminder for a single route, or opens the route chooser first when the stop
 * serves several routes. The chooser uses compact route chips instead of keeping a select and a
 * lead-time picker on the stop screen.
 */
export function AlightReminderControl({
  stopId,
  routes,
  reminder,
  leadTimeSeconds = DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS,
}: AlightReminderControlProps) {
  // One entry per route: a stop can list the same route as both live and scheduled.
  const options = [...new Map(routes.map((route) => [route.routeId, route])).values()]
  const [optionsOpen, setOptionsOpen] = useState(false)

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
      <div className="stop-reminder stop-reminder--status" role="status">
        <span className="stop-reminder-status-icon" aria-hidden="true">{blocked.icon}</span>
        <div className="stop-reminder-status-copy">
          <p className="stop-reminder-status-label">{blocked.label}</p>
          <p className={blocked.showDetail ? 'stop-reminder-status-detail' : 'visually-hidden'}>
            {blocked.detail}
          </p>
        </div>
      </div>
    )
  }

  if (!canToggle) return null

  const routeId = options[0]?.routeId ?? ''
  const multiRoute = options.length > 1
  const buttonLabel = reminder.busy ? 'Working' : watchedRouteId ? `Reminding · ${watchedRouteId}` : 'Remind me'
  const buttonAriaLabel = watchedRouteId
    ? `Stop reminder for route ${watchedRouteId}`
    : multiRoute ? 'Remind me: choose a route' : `Remind me before route ${routeId} arrives`
  const buttonIcon = watchedRouteId ? <BellRingIcon size={16} /> : <BellIcon size={16} />

  const reminderAction = multiRoute && !watchedRouteId ? (
    <Popover.Root open={optionsOpen} onOpenChange={setOptionsOpen}>
      <Popover.Trigger
        render={(
          <Button
            className="stop-reminder-action"
            label={buttonLabel}
            ariaLabel={buttonAriaLabel}
            title={description}
            variant="secondary"
            icon={buttonIcon}
            disabled={reminder.busy || routeId === ''}
            busy={reminder.busy}
            ariaDescribedBy={detailId}
            expanded={optionsOpen}
            controls={`stop-reminder-options-${stopId}`}
            onClick={() => undefined}
          />
        )}
      />
      {optionsOpen && (
        <Popover.Portal>
          <Popover.Positioner className="stop-reminder-options-positioner" sideOffset={6} collisionPadding={8}>
            <Popover.Popup
              id={`stop-reminder-options-${stopId}`}
              className="stop-reminder-options-popup"
              aria-label="Reminder route"
            >
              <div className="stop-reminder-route-chips">
                {options.map((route) => (
                  <RouteChip
                    key={route.routeId}
                    routeId={route.routeId}
                    routeColor={route.routeColor}
                    ariaLabel={`Remind me for route ${route.routeId}`}
                    title={route.routeName}
                    size="compact"
                    onClick={() => {
                      setOptionsOpen(false)
                      reminder.enable(route.routeId, leadTimeSeconds)
                    }}
                  />
                ))}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      )}
    </Popover.Root>
  ) : (
    <Button
      className="stop-reminder-action"
      label={buttonLabel}
      ariaLabel={buttonAriaLabel}
      title={description}
      variant="secondary"
      icon={buttonIcon}
      disabled={reminder.busy || (!watchedRouteId && routeId === '')}
      busy={reminder.busy}
      pressed={watchedRouteId !== null}
      ariaDescribedBy={detailId}
      onClick={watchedRouteId ? reminder.disable : () => reminder.enable(routeId, leadTimeSeconds)}
    />
  )

  return (
    <div className="stop-reminder">
      <div className="stop-reminder-row recipe-detail-action-slot">{reminderAction}</div>
      <span id={detailId} className="visually-hidden">{description}</span>
      {/* The live region is always mounted and starts empty so a failed change is announced. */}
      <ReminderError message={reminder.errorMessage} />
    </div>
  )
}
