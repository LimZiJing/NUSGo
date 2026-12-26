import { Button, IconButton } from '../../../ui/button'
import { CloseIcon, FavoriteIcon, BusIcon, LocateOffIcon } from '../../../ui/icons'
import { SkeletonRows } from '../../../ui/skeleton'
import type { StopListEntry } from '../data/stop-list-data'
import { StopCard } from './stop-card'
import { ArrivalStatusLine } from './stop-departure-list'

export function StopList({
  entries,
  selectedStopList,
  loading,
  locationNotice,
  noLiveData,
  liveArrivalMessage,
  onSelectStopList,
  onToggleFavorite,
  onToggleExpanded,
  onSelectRoute,
  onDismissLocationNotice,
}: {
  readonly entries: readonly StopListEntry[]
  readonly selectedStopList: 'nearby' | 'favourites'
  readonly loading: boolean
  readonly locationNotice: string | null
  readonly noLiveData: boolean
  readonly liveArrivalMessage: string | null
  readonly onSelectStopList: (list: 'nearby' | 'favourites') => void
  readonly onToggleFavorite: (stopId: string) => void
  readonly onToggleExpanded: (stopId: string) => void
  readonly onSelectRoute: (routeId: string, stopId: string) => void
  readonly onDismissLocationNotice: () => void
}) {
  return (
    <>
      {liveArrivalMessage && (
        <ArrivalStatusLine message={liveArrivalMessage} className="recipe-status-row stop-live-arrival-message" />
      )}
      {locationNotice && selectedStopList === 'nearby' && (
        <div className="recipe-status-row stops-location-notice" role="status">
          <span className="status-icon" aria-hidden="true"><LocateOffIcon size={16} /></span>
          <span className="stops-location-notice-label" aria-hidden="true">Using map centre</span>
          <span className="visually-hidden">{locationNotice}</span>
          <IconButton
            variant="plain"
            label="Dismiss location notice"
            icon={<CloseIcon />}
            onClick={onDismissLocationNotice}
          />
        </div>
      )}
      {entries.length ? (
        <div className="stops-list-region navigation-panel-scroll-content stops-card-list">
          {entries.map(({ stop, distanceMeters, favorite, expanded }) => (
            <StopCard
              key={stop.id}
              stopId={stop.id}
              stopName={stop.longName}
              distanceMeters={distanceMeters}
              favorite={favorite}
              expanded={expanded}
              noLiveData={noLiveData}
              live={stop.live}
              pollState={stop.pollState}
              liveArrivalMessage={stop.liveArrivalMessage}
              departures={stop.departures}
              scheduledDepartures={stop.scheduledDepartures}
              publicServices={stop.publicServices}
              onToggleFavorite={onToggleFavorite}
              onToggleExpanded={onToggleExpanded}
              onSelectRoute={onSelectRoute}
            />
          ))}
        </div>
      ) : loading ? (
        <>
          <div className="stops-loading-region stops-list-region navigation-panel-scroll-content">
            <SkeletonRows variant="stop" count={5} />
          </div>
          <p className="visually-hidden" role="status" aria-live="polite">Loading stops…</p>
        </>
      ) : selectedStopList === 'favourites' ? (
        <div className="stops-empty stops-list-region navigation-panel-scroll-content stops-empty--favourites">
          <FavoriteIcon filled={false} className="stops-empty-icon" />
          <p>No favourites? Use the Star icon to favourite stops.</p>
          <Button
            variant="secondary"
            label="Browse stops"
            icon={<BusIcon />}
            onClick={() => onSelectStopList('nearby')}
          />
        </div>
      ) : (
        <p className="stops-empty stops-list-region">
          No stops available.
        </p>
      )}
    </>
  )
}
