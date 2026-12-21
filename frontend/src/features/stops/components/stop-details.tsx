import { BackButton } from '../../../ui/back-button'
import { NavigateButton } from '../../../ui/navigate-button'
import { Button, IconButton } from '../../../ui/button'
import { InfoPill } from '../../../ui/info-pill'
import { BusIcon, ChevronRightIcon, FavoriteIcon } from '../../../ui/icons'
import type { ReminderState } from '../../../domain/push/push-notifications'
import type { PushReminderLeadTimeSeconds } from '@nusgo/shared/push/reminders'
import type { StopDetailsModel } from '../data/stop-details-model'
import { AlightReminderControl } from './alight-reminder-control'
import { StopDepartureList } from './stop-departure-list'

export function StopDetails({
  stop,
  favorite,
  liveArrivalMessage,
  reminder = null,
  reminderLeadTime,
  backLabel = 'Back to stops',
  onBackToStops,
  onSelectOppositeStop,
  onSelectRoute,
  onNavigateToStop,
  onToggleFavorite,
}: {
  readonly stop: StopDetailsModel
  readonly favorite: boolean
  readonly liveArrivalMessage: string | null
  /** Supplied by app composition; absent when the browser cannot hold a reminder. */
  readonly reminder?: ReminderState | null
  /** Lead time default chosen in Settings → Notifications. */
  readonly reminderLeadTime?: PushReminderLeadTimeSeconds
  readonly backLabel?: string
  readonly onBackToStops: () => void
  readonly onSelectOppositeStop: (stopId: string) => void
  readonly onSelectRoute: (routeId: string, stopId: string) => void
  readonly onNavigateToStop: (stopId: string) => void
  readonly onToggleFavorite: (stopId: string) => void
}) {
  const oppositeStop = stop.oppositeStop

  return (
    <div className="stop-selection" data-testid="stop-detail">
      <BackButton label={backLabel} onClick={onBackToStops} />
      <div className="stop-identity">
        <div className="stop-identity-copy">
          <h2
            id="stops-content-heading"
            className="stop-selection-name"
            aria-label={`${stop.longName}, bus stop`}
          >
            <BusIcon className="location-identity-icon location-identity-icon--stop" />
            <span>{stop.longName}</span>
          </h2>
          <span className="stop-id">
            {stop.id}
            {(stop.live || stop.pollState === 'failing') && (
              <InfoPill
                text={stop.pollState === 'failing' ? 'RETRYING' : 'LIVE'}
                colorScheme={stop.pollState === 'failing' ? 'error' : 'success'}
                leadingDot
                pulse={stop.pollState !== 'idle'}
              />
            )}
          </span>
        </div>
        <IconButton
          className="stop-favorite"
          variant="plain"
          label={`${favorite ? 'Remove' : 'Add'} ${stop.longName}, bus stop ${favorite ? 'from' : 'to'} favourites`}
          icon={<FavoriteIcon filled={favorite} />}
          pressed={favorite}
          onClick={() => onToggleFavorite(stop.id)}
        />
      </div>
      <div className="stop-actions">
        <NavigateButton
          ariaLabel="Navigate to this stop"
          onClick={() => onNavigateToStop(stop.id)}
        />
        {oppositeStop ? (
          <Button
            variant="secondary"
            label="Opposite stop"
            trailingIcon={<ChevronRightIcon />}
            ariaLabel={`Opposite bus stop: ${oppositeStop.longName}, ${oppositeStop.id}`}
            onClick={() => onSelectOppositeStop(oppositeStop.id)}
          />
        ) : null}
      </div>
      {liveArrivalMessage && (
        <p className="recipe-status-row stop-live-arrival-message" role="status">
          {liveArrivalMessage}
        </p>
      )}
      {reminder && (
        <AlightReminderControl
          stopId={stop.id}
          // Canonical routes remain available while arrivals or service hours are unavailable.
          routes={stop.reminderRoutes}
          reminder={reminder}
          leadTimeSeconds={reminderLeadTime}
        />
      )}
      <div className="recipe-card stop-departures">
        <StopDepartureList
          departures={stop.departures}
          scheduledDepartures={stop.scheduledDepartures}
          liveArrivalMessage={stop.liveArrivalMessage}
          publicServices={stop.publicServices}
          onSelectRoute={(routeId) => onSelectRoute(routeId, stop.id)}
        />
      </div>
    </div>
  )
}
