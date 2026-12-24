import { useState, type RefObject } from 'react'
import type { VenueSearchResult } from '../../../domain/venue/search'
import { findNearbyShuttleStops, type TransitIndex } from '../../../domain/transit'
import { formatVenueFloorAndBuilding, hasVenueCoordinates } from '../../../domain/venue/details'
import { getVenueSearchPresentation } from '../../../domain/venue/search'
import { getRouteContrastTextColor } from '../../../domain/transit/route-color'
import nusmodsLogoUrl from '../../../ui/brand-assets/nusmods-logo.svg'
import { NavigateButton } from '../../../ui/navigate-button'
import { Select } from '../../../ui/select'
import type { BuildingEntry, BuildingIndex } from '../../../domain/venue/building-index'
import type { Venue } from '@nusgo/shared/venue/types'
import { BuildingIcon, BusIcon, ChevronRightIcon } from '../../../ui/icons'
import { BackButton } from '../../../ui/back-button'
import { Button } from '../../../ui/button'
import { VenueIcon } from '../../../ui/venue-icon'

interface VenueDetailsProps {
  readonly venue: VenueSearchResult
  readonly transitIndex: TransitIndex | null
  readonly buildings: BuildingIndex | null
  readonly headingRef: RefObject<HTMLHeadingElement | null>
  readonly backLabel?: string
  readonly onBack?: () => void
  readonly onNavigateToVenue?: (venueCode: string) => void
  readonly onFocusStop: (stopId: string, focusTarget?: HTMLElement) => void
}

interface NearbyStopsProps {
  readonly location: Venue['location']
  readonly transitIndex: TransitIndex | null
  readonly onFocusStop: (stopId: string, focusTarget?: HTMLElement) => void
}

function NearbyStops({ location, transitIndex, onFocusStop }: NearbyStopsProps) {
  const transitAvailable = transitIndex !== null
  const nearbyStops = transitIndex ? findNearbyShuttleStops(location, transitIndex) : []

  return (
    <section className="venue-nearby-stops" aria-labelledby="venue-nearby-stops-heading">
      <h4 id="venue-nearby-stops-heading" className="recipe-section-heading">
        <BusIcon />
        Nearby bus stops within 250 m
      </h4>
      {!transitAvailable ? (
        <p className="recipe-status-row venue-nearby-empty" role="status">Nearby stops are unavailable right now.</p>
      ) : nearbyStops.length === 0 ? (
        <p className="recipe-status-row venue-nearby-empty" role="status">No NUS bus stops within 250 m.</p>
      ) : (
        <div className="venue-nearby-stop-list">
          {nearbyStops.map(({ stop, services }) => (
            <Button
              key={stop.id}
              className="recipe-card recipe-list-row nearby-stop-row"
              type="button"
              data-stop-id={stop.id}
              ariaLabel={`Nearby bus stop ${stop.longName}, code ${stop.id}, services ${services.map(({ id }) => id).join(', ')}. View stop details`}
              onClick={(event) => onFocusStop(stop.id, event.currentTarget)}
            >
              <span className="nearby-stop-identity">
                <span className="nearby-stop-name">
                  <BusIcon className="location-identity-icon location-identity-icon--stop" />
                  <strong>{stop.longName}</strong>
                </span>
                <small>{stop.id}</small>
              </span>
              <span className="nearby-stop-services" aria-hidden="true">
                {services.map((route) => (
                  <span
                    key={route.id}
                    className="venue-detail-service-badge"
                    data-service-id={route.id}
                    style={{
                      backgroundColor: route.color,
                      color: getRouteContrastTextColor(route.color),
                    }}
                  >
                    {route.id}
                  </span>
                ))}
              </span>
              <ChevronRightIcon className="nearby-stop-arrow" />
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}

function NusmodsLink({ venueCode }: { readonly venueCode: string }) {
  return (
    <a
      className="venue-detail-action venue-detail-nusmods recipe-detail-action"
      href={`https://nusmods.com/venues/${encodeURIComponent(venueCode)}`}
      target="_blank"
      rel="noreferrer"
    >
      <span>View in</span>
      <img src={nusmodsLogoUrl} alt="NUSMods" />
    </a>
  )
}

export function VenueDetails({
  venue,
  transitIndex,
  buildings,
  headingRef,
  backLabel,
  onBack,
  onNavigateToVenue,
  onFocusStop,
}: VenueDetailsProps) {
  const hasCoordinates = hasVenueCoordinates(venue.venue)
  const isFood = venue.venue.kind === 'food'
  const presentation = getVenueSearchPresentation(venue.code, venue.venue)
  const buildingName = venue.venue.kind === 'room' && venue.venue.buildingId
    ? buildings?.byId.get(venue.venue.buildingId)?.name
    : undefined
  const floorAndBuilding = venue.venue.kind === 'food'
    ? null
    : formatVenueFloorAndBuilding(venue.venue.floor, buildingName)
  const venueLocation = venue.venue.location

  return (
    <div
      id="explore-content-panel"
      className="navigation-panel-content navigation-panel-scroll-content explore-content-panel explore-content-detail"
    >
      {backLabel && onBack && (
        <div className="recipe-detail-back">
          <BackButton showDestination label={backLabel} onClick={onBack} />
        </div>
      )}
      <div className="recipe-card recipe-detail-card venue-detail-card">
        <div className="recipe-detail-header venue-detail-header">
          <div className="venue-detail-identity recipe-detail-identity">
            <div className="recipe-detail-heading">
              <span className="recipe-detail-icon" aria-hidden="true">
                <VenueIcon venue={venue.venue} />
              </span>
              <h3
                id="explore-venue-detail-heading"
                className="venue-detail-title recipe-detail-title"
                ref={headingRef}
                tabIndex={-1}
                aria-label={isFood ? `${presentation.title}, ${presentation.detail}` : `${venue.code}, room`}
              >
                {presentation.title}
              </h3>
            </div>
            <p className="venue-detail-name recipe-detail-subname recipe-detail-meta">{presentation.detail}</p>
            {floorAndBuilding && (
              <p className="venue-detail-location recipe-detail-meta">
                <BuildingIcon className="venue-detail-icon venue-detail-building-icon" />
                <span>{floorAndBuilding}</span>
              </p>
            )}
          </div>
        </div>
        <div className="venue-detail-actions recipe-detail-actions">
          <NavigateButton
            disabled={!hasCoordinates}
            onClick={() => onNavigateToVenue?.(venue.code)}
          />
          {!isFood && <NusmodsLink venueCode={venue.code} />}
        </div>
      </div>
      {hasCoordinates && venueLocation && (
        <NearbyStops location={venueLocation} transitIndex={transitIndex} onFocusStop={onFocusStop} />
      )}
    </div>
  )
}

interface BuildingDetailsProps {
  readonly building: BuildingEntry
  readonly roomCount: number
  /** The NUSMods venue page of a building that is itself a venue (for example LT17); absent otherwise. */
  readonly nusmodsVenueCode?: string
  readonly transitIndex: TransitIndex | null
  readonly headingRef: RefObject<HTMLHeadingElement | null>
  readonly backLabel?: string
  readonly onBack?: () => void
  readonly onNavigateToBuilding?: (buildingId: string, partId?: string) => void
  /** Called when the Building select changes; null means "All buildings". */
  readonly onSelectPart?: (partId: string | null) => void
  readonly onFocusStop: (stopId: string, focusTarget?: HTMLElement) => void
}

export function BuildingDetails({
  building,
  roomCount,
  nusmodsVenueCode,
  transitIndex,
  headingRef,
  backLabel,
  onBack,
  onNavigateToBuilding,
  onSelectPart,
  onFocusStop,
}: BuildingDetailsProps) {
  const { buildings } = building
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null)
  const selectedPart = buildings.find((part) => part.id === selectedPartId) ?? null
  const hasChips = buildings.length > 1 && buildings.every((part) => part.partLabel !== undefined)
  // Buildings that share one address would only repeat it, so say it once.
  const sharedAddress = buildings[0]?.address && buildings.every((part) => part.address === buildings[0].address)
    ? buildings[0].address
    : null
  const navigationTarget = selectedPart ?? null

  return (
    <div
      id="explore-content-panel"
      className="navigation-panel-content navigation-panel-scroll-content explore-content-panel explore-content-detail"
    >
      {backLabel && onBack && (
        <div className="recipe-detail-back">
          <BackButton showDestination label={backLabel} onClick={onBack} />
        </div>
      )}
      <div className="recipe-card recipe-detail-card venue-detail-card">
        <div className="recipe-detail-header venue-detail-header">
          <div className="venue-detail-identity recipe-detail-identity">
            <div className="recipe-detail-heading">
              <span className="recipe-detail-icon" aria-hidden="true">
                <BuildingIcon className="location-identity-icon location-identity-icon--building" />
              </span>
              <h3
                id="explore-venue-detail-heading"
                className="venue-detail-title recipe-detail-title"
                ref={headingRef}
                tabIndex={-1}
                aria-label={`${building.name}, building`}
              >
                {building.name}
              </h3>
            </div>
            {sharedAddress && <p className="venue-detail-name recipe-detail-subname recipe-detail-meta">{sharedAddress}</p>}
          </div>
        </div>
        {!hasChips && buildings.length > 1 && sharedAddress && (
          <p className="recipe-status-row venue-building-parts-note">{`${buildings.length} buildings, each marked on the map.`}</p>
        )}
        <div className="venue-detail-actions recipe-detail-actions">
          <NavigateButton onClick={() => onNavigateToBuilding?.(building.id, navigationTarget?.id)} />
          {nusmodsVenueCode && <NusmodsLink venueCode={nusmodsVenueCode} />}
          {hasChips && (
            <Select
              className="venue-building-picker"
              label="Building"
              hideLabel
              value={selectedPartId ?? ''}
              options={[
                { value: '', label: 'All buildings' },
                ...buildings.map((part) => ({ value: part.id, label: part.partLabel ?? part.name })),
              ]}
              onChange={(value) => {
                const partId = value || null
                setSelectedPartId(partId)
                onSelectPart?.(partId)
              }}
            />
          )}
        </div>
        <p className="recipe-status-row venue-building-parts-note">
          {selectedPart && !sharedAddress && selectedPart.address ? `${selectedPart.address}. ` : ''}
          {selectedPart || roomCount === 0
            ? 'Rooms and facilities are not added yet.'
            : `${roomCount} ${roomCount === 1 ? 'room' : 'rooms'}`}
        </p>
      </div>
      {!hasChips && buildings.length > 1 && !sharedAddress && (
        <section className="recipe-card venue-building-parts" aria-labelledby="venue-building-parts-heading">
          <h4 id="venue-building-parts-heading" className="recipe-section-heading">Buildings in this group</h4>
          <ul>
            {buildings.map((part, index) => (
              <li key={part.id}>{`Part ${index + 1}${part.address ? ` · ${part.address}` : ''}`}</li>
            ))}
          </ul>
        </section>
      )}
      <NearbyStops location={selectedPart?.location ?? building.location} transitIndex={transitIndex} onFocusStop={onFocusStop} />
    </div>
  )
}
