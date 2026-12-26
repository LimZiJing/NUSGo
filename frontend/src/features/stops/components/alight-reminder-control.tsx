import { Popover } from '@base-ui/react/popover'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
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
    <p className="recipe-error-banner stop-reminder-error" role="alert">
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
  const buttonRef = useRef<HTMLButtonElement>(null)
  const blockedBannerRef = useRef<HTMLDivElement>(null)

  const blocked = unavailableStatus(reminder.availability, reminder.permission)
  const wasBlockedRef = useRef(blocked !== null)
  useEffect(() => {
    const wasBlocked = wasBlockedRef.current
    wasBlockedRef.current = blocked !== null
    if (blocked === null || wasBlocked) return
    // A refusal replaces the focused bell with this banner; keep keyboard users on what replaced it.
    if (document.activeElement === null || document.activeElement === document.body) {
      blockedBannerRef.current?.focus()
    }
  }, [blocked])
  const watchedRouteId = reminder.watchedRouteId
  const canToggle = blocked === null && (watchedRouteId !== null || options.length > 0)
  const detailId = `stop-reminder-description-${stopId}`
  const effectiveLeadTime = watchedRouteId
    ? reminder.watchedLeadTimeSeconds ?? leadTimeSeconds
    : leadTimeSeconds
  const description = watchedRouteId
    ? `Reminding for route ${watchedRouteId}. One alert, ${describeLeadTime(effectiveLeadTime)} before arrival.`
    : `One alert, ${describeLeadTime(effectiveLeadTime)} before arrival.`
  const routeId = options[0]?.routeId ?? ''
  const multiRoute = options.length > 1
  const pickerAvailable = multiRoute && !watchedRouteId
  const pickerOpen = optionsOpen && pickerAvailable
  // Busy and missing-route states announce unavailability but keep the same button element in place,
  // so focus is never dropped by a swapped control.
  const interactionDisabled = reminder.busy || (!watchedRouteId && routeId === '')
  const buttonLabel = reminder.busy ? 'Working' : watchedRouteId ? `Reminding · ${watchedRouteId}` : 'Remind me'
  const buttonAriaLabel = watchedRouteId
    ? `Stop reminder for route ${watchedRouteId}`
    : multiRoute ? 'Remind me: choose a route' : `Remind me before route ${routeId} arrives`
  const buttonIcon = watchedRouteId ? <BellRingIcon size={16} /> : <BellIcon size={16} />

  const handleActionClick = (event: MouseEvent<HTMLButtonElement>): void => {
    if (interactionDisabled) {
      event.preventDefault()
      return
    }
    if (pickerAvailable) return
    if (watchedRouteId) reminder.disable()
    else reminder.enable(routeId, leadTimeSeconds)
  }

  const reminderAction = (
    <Popover.Root
      open={pickerOpen}
      onOpenChange={(open) => {
        if (!pickerAvailable || interactionDisabled) return
        setOptionsOpen(open)
      }}
    >
      <Popover.Trigger
        render={(
          <Button
            ref={buttonRef}
            className="stop-reminder-action"
            label={buttonLabel}
            ariaLabel={buttonAriaLabel}
            title={description}
            variant="secondary"
            icon={buttonIcon}
            ariaDisabled={interactionDisabled}
            busy={reminder.busy}
            pressed={watchedRouteId !== null}
            ariaDescribedBy={detailId}
            expanded={pickerAvailable ? pickerOpen : undefined}
            controls={pickerAvailable ? `stop-reminder-options-${stopId}` : undefined}
            onClick={handleActionClick}
          />
        )}
      />
      {pickerOpen && (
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
                      // The chip unmounts with the picker; keep focus on the bell that opened it.
                      buttonRef.current?.focus()
                    }}
                  />
                ))}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      )}
    </Popover.Root>
  )

  if (!blocked && !canToggle) return null

  return (
    <div className="stop-reminder">
      {blocked ? (
        <div
          ref={blockedBannerRef}
          className="recipe-error-banner stop-reminder--status"
          role="status"
          tabIndex={-1}
        >
          <span className="stop-reminder-status-icon" aria-hidden="true">{blocked.icon}</span>
          <div className="stop-reminder-status-copy">
            <p className="stop-reminder-status-label">{blocked.label}</p>
            <p className={blocked.showDetail ? 'stop-reminder-status-detail' : 'visually-hidden'}>
              {blocked.detail}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="stop-reminder-row recipe-detail-action-slot">{reminderAction}</div>
          <span id={detailId} className="visually-hidden">{description}</span>
        </>
      )}
      {/* The live region stays mounted in both branches, starting empty, so a failed change that
          flips capability to blocked is still announced instead of mounting a filled alert late. */}
      <ReminderError message={reminder.errorMessage} />
    </div>
  )
}
