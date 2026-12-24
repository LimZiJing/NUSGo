import { BackButton } from '../../../ui/back-button'
import { NavigateButton } from '../../../ui/navigate-button'
import { Button, IconButton } from '../../../ui/button'
import { InfoPill } from '../../../ui/info-pill'
import { ArrowLeftRightIcon, BusIcon, FavoriteIcon } from '../../../ui/icons'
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
      <div className="recipe-detail-back">
        <BackButton showDestination label={backLabel} onClick={onBackToStops} />
      </div>
      <div className="recipe-card recipe-detail-card stop-detail-card">
        <div className="recipe-detail-header stop-detail-header">
          <div className="stop-identity recipe-detail-identity">
            <div className="recipe-detail-heading">
              <span className="recipe-detail-icon" aria-hidden="true">
                <BusIcon className="location-identity-icon location-identity-icon--stop" />
              </span>
              <h2
                id="stops-content-heading"
                className="stop-selection-name recipe-detail-title"
                aria-label={`${stop.longName}, bus stop`}
              >
                {stop.longName}
              </h2>
              <IconButton
                className="stop-favorite"
                variant="plain"
                label={`${favorite ? 'Remove' : 'Add'} ${stop.longName}, bus stop ${favorite ? 'from' : 'to'} favourites`}
                icon={<FavoriteIcon filled={favorite} />}
                pressed={favorite}
                onClick={() => onToggleFavorite(stop.id)}
              />
            </div>
            <div className="stop-identity-meta recipe-detail-meta">
              <span className="stop-id recipe-detail-subname">{stop.id}</span>
              {(stop.live || stop.pollState === 'failing') && (
                <InfoPill
                  className="stop-identity-status"
                  text={stop.pollState === 'failing' ? 'RETRYING' : 'LIVE'}
                  colorScheme={stop.pollState === 'failing' ? 'error' : 'success'}
                  leadingDot
                  pulse={stop.pollState !== 'idle'}
                />
              )}
              {oppositeStop ? (
                <Button
                  className="stop-opposite-button"
                  variant="secondary"
                  label="Opposite"
                  title="Opposite bus stop"
                  icon={<ArrowLeftRightIcon />}
                  ariaLabel={`Opposite bus stop: ${oppositeStop.longName}, ${oppositeStop.id}`}
                  onClick={() => onSelectOppositeStop(oppositeStop.id)}
                />
              ) : null}
            </div>
          </div>
        </div>
        <div className="stop-actions recipe-detail-actions">
          <NavigateButton
            ariaLabel="Navigate to this stop"
            onClick={() => onNavigateToStop(stop.id)}
          />
          {reminder && (
            <AlightReminderControl
              stopId={stop.id}
              // Canonical routes remain available while arrivals or service hours are unavailable.
              routes={stop.reminderRoutes}
              reminder={reminder}
              leadTimeSeconds={reminderLeadTime}
            />
          )}
        </div>
      </div>
      {liveArrivalMessage && (
        <p className="recipe-status-row stop-live-arrival-message" role="status">
          {liveArrivalMessage}
        </p>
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
