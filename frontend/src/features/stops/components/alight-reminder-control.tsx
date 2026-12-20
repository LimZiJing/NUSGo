import { useState, type ReactNode } from 'react'
import type { PushReminderLeadTimeSeconds } from '@nusgo/shared/push/reminders'
import { PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS, DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS } from '@nusgo/shared/push/reminders'
import { Button } from '../../../ui/button'
import { BellIcon, BellOffIcon, BellRingIcon } from '../../../ui/icons'
import { SegmentedControl } from '../../../ui/segmented-control'
import { Select } from '../../../ui/select'
import type { PushAvailability, PushPermission, ReminderState } from '../../../domain/push/push-notifications'

export interface AlightReminderRoute {
  readonly routeId: string
  readonly routeName: string
}

interface AlightReminderControlProps {
  readonly stopId: string
  /** Shuttle routes this stop serves, live or currently outside their service hours. */
  readonly routes: readonly AlightReminderRoute[]
  readonly reminder: ReminderState
}

/** Compact lead-time label; the accessible label spells out the full phrase. */
function describeLeadTime(seconds: PushReminderLeadTimeSeconds): string {
  return `${Math.round(seconds / 60)} min`
}

const LEAD_TIME_OPTIONS = PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS.map((seconds) => {
  const minutes = Math.round(seconds / 60)
  return {
    value: String(seconds),
    label: (
      <>
        <span aria-hidden="true">{minutes}m</span>
        <span className="visually-hidden">
          {minutes === 1 ? '1 minute' : `${minutes} minutes`} before arrival
        </span>
      </>
    ),
  }
})

function leadTimeFromValue(value: string): PushReminderLeadTimeSeconds {
  const match = PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS.find((seconds) => String(seconds) === value)
  return match ?? DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS
}

function statusCopy(
  availability: PushAvailability,
  permission: PushPermission,
  watchedRouteId: string | null,
  watchedLeadTimeSeconds: PushReminderLeadTimeSeconds | null,
  fallbackLeadTimeSeconds: PushReminderLeadTimeSeconds,
): { title: string; detail: string; icon: ReactNode } {
  if (availability === 'needs-home-screen') {
    return {
      title: 'Add NUSGo to Home Screen',
      detail: 'Safari Share → Add to Home Screen',
      icon: <BellIcon size={18} />,
    }
  }
  if (availability === 'unsupported') {
    return {
      title: 'Reminders unavailable',
      detail: 'Not available in this browser.',
      icon: <BellOffIcon size={18} />,
    }
  }
  if (permission === 'denied') {
    return {
      title: 'Notifications blocked',
      detail: 'Allow them in browser settings.',
      icon: <BellOffIcon size={18} />,
    }
  }
  if (watchedRouteId) {
    return {
      title: `Reminding · ${watchedRouteId} · ${describeLeadTime(watchedLeadTimeSeconds ?? fallbackLeadTimeSeconds)}`,
      detail: 'Live ETA · one alert',
      icon: <BellRingIcon size={18} />,
    }
  }
  return {
    title: 'Arrival reminder',
    detail: 'Live ETA · one alert',
    icon: <BellIcon size={18} />,
  }
}

/**
 * The "remind me" control on stop details (#503).
 *
 * Reminders are evaluated from arrival snapshots the server already publishes, so this control
 * only registers a stop-and-route watch; it never turns on location tracking.
 */
export function AlightReminderControl({ stopId, routes, reminder }: AlightReminderControlProps) {
  // One entry per route: a stop can list the same route as both live and scheduled.
  const options = [...new Map(routes.map(({ routeId, routeName }) => [routeId, {
    value: routeId,
    label: routeName === routeId ? routeId : `${routeId} · ${routeName}`,
  }])).values()]
  const [selectedRouteId, setSelectedRouteId] = useState(options[0]?.value ?? '')
  // Keep the chosen route valid when the routes under the control change.
  const routeId = options.some(({ value }) => value === selectedRouteId)
    ? selectedRouteId
    : options[0]?.value ?? ''
  const [leadTimeSeconds, setLeadTimeSeconds] = useState<PushReminderLeadTimeSeconds>(
    DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS,
  )

  const copy = statusCopy(
    reminder.availability,
    reminder.permission,
    reminder.watchedRouteId,
    reminder.watchedLeadTimeSeconds,
    leadTimeSeconds,
  )
  const detailId = `stop-reminder-description-${stopId}`
  const canToggle = reminder.availability === 'available' &&
    reminder.permission !== 'denied' &&
    (reminder.watchedRouteId !== null || options.length > 0)

  return (
    <div className="stop-reminder">
      <div className="stop-reminder-summary">
        <span className="menu-icon-tile stop-reminder-icon" aria-hidden="true">
          {copy.icon}
        </span>
        <div className="stop-reminder-copy">
          <p className="stop-reminder-title">{copy.title}</p>
          <p className="stop-reminder-description" id={detailId}>{copy.detail}</p>
        </div>
      </div>
      {canToggle && (
        <div className="stop-reminder-actions">
          {/* An existing watch is only ever cancelled, so the route and lead-time choices retire with it. */}
          {!reminder.watchedRouteId && options.length > 1 && (
            <Select
              className="stop-reminder-route"
              label="Route"
              value={routeId}
              options={options}
              size="lg"
              onChange={setSelectedRouteId}
            />
          )}
          {!reminder.watchedRouteId && (
            <div className="stop-reminder-lead-time">
              <span className="stop-reminder-control-label" aria-hidden="true">Remind before</span>
              <SegmentedControl
                label="Remind before"
                value={String(leadTimeSeconds)}
                options={LEAD_TIME_OPTIONS}
                onValueChange={(value) => setLeadTimeSeconds(leadTimeFromValue(value))}
              />
            </div>
          )}
          <Button
            className="stop-reminder-action"
            label={reminder.busy ? 'Working' : reminder.watchedRouteId ? 'Stop reminder' : 'Remind me'}
            variant={reminder.watchedRouteId ? 'secondary' : 'primary'}
            icon={reminder.watchedRouteId ? <BellOffIcon size={16} /> : <BellIcon size={16} />}
            disabled={reminder.busy || (!reminder.watchedRouteId && routeId === '')}
            busy={reminder.busy}
            ariaDescribedBy={detailId}
            onClick={reminder.watchedRouteId ? reminder.disable : () => reminder.enable(routeId, leadTimeSeconds)}
          />
        </div>
      )}
      {/*
        The live region is always mounted and starts empty. A conditionally mounted alert would not
        be announced when it appears, so a failed change could go unnoticed by a screen reader.
      */}
      <p className="stop-reminder-error" role="alert">{reminder.errorMessage}</p>
    </div>
  )
}
