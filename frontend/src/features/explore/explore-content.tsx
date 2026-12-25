import { useMemo, type ReactNode } from 'react'
import type { VenueMap } from '@nusgo/shared/venue/types'
import { EMPTY_BUILDING_INDEX, type BuildingIndex } from '../../domain/venue/building-index'
import { linkVenuesToBuildings } from '../../domain/venue/building-links'
import type { ExploreSearchKind } from '../../domain/venue/explore-search'
import type { TransitIndex } from '../../domain/transit'
import { SegmentedControl } from '../../ui/segmented-control.tsx'
import type { MobileSheetDetent } from '../../ui/mobile/mobile-sheet/mobile-sheet-detent.ts'
import type { ExplorePanelFocusBindings } from './hooks/use-explore-panel-focus.ts'
import type { ExploreMode, ExploreState } from './state/explore-state.ts'
import type { ExplorePanelStatus } from './state/explore-panel-status.ts'
import { BusRouteList } from './components/bus-route-list.tsx'
import type { RouteStopFocusRequest } from './route-stop-focus.ts'
import { BuildingDetails, VenueDetails } from './components/venue-details.tsx'
import { VenueSearch } from './components/venue-search.tsx'
import './styles/explore-content.css'

const EXPLORE_LABELS = { venue: 'Find venue', busRoutes: 'Bus routes' } as const
const RETURN_LABELS: Readonly<Record<ExploreMode, string>> = {
  neutral: EXPLORE_LABELS.venue,
  'venue-search': EXPLORE_LABELS.venue,
  'venue-detail': 'Venue details',
  'bus-routes': EXPLORE_LABELS.busRoutes,
}

function getVenueDetailReturnLabel(state: ExploreState): string {
  return RETURN_LABELS[state.history.at(-1)?.mode ?? 'venue-search']
}

interface ExploreContentProps {
  state: ExploreState
  venues: VenueMap | null
  buildings?: BuildingIndex | null
  transitIndex?: TransitIndex | null
  sheetDetent?: MobileSheetDetent
  onRestore?: () => void
  status?: ExplorePanelStatus | null
  selectedRouteId?: string | null
  routeStopFocusRequest?: RouteStopFocusRequest | null
  onRouteStopFocusHandled?: (sequence: number) => void
  onRouteSelect: (routeId: string) => void
  onQueryChange: (query: string) => void
  onKindChange: (kind: ExploreSearchKind | null) => void
  onNavigateToVenue?: (venueCode: string) => void
  onNavigateToBuilding?: (buildingId: string, partId?: string) => void
  onSelectBuildingPart?: (buildingId: string, partId: string | null) => void
  onSearchFocus?: () => void
  community?: {
    readonly active: boolean
    readonly selectedWaypointLabel: string | null
    readonly content: ReactNode
    readonly onModeChange: (active: boolean) => void
    readonly onOpen: () => void
  }
  focus: ExplorePanelFocusBindings
}

function getExplorePanelHeading(state: ExploreState, communityMode: boolean): string {
  if (communityMode) return 'Community Waypoints'
  if (state.mode === 'bus-routes') return EXPLORE_LABELS.busRoutes
  if (state.mode === 'venue-detail') return 'Venue details'
  return EXPLORE_LABELS.venue
}

function getExplorePanelAnnouncement(
  state: ExploreState,
  buildingName?: string,
  communityMode = false,
): string | null {
  if (communityMode) return 'Community Waypoints opened.'
  if (state.mode === 'bus-routes') return null
  if (state.mode === 'venue-detail' && buildingName) return `Building details opened for ${buildingName}.`
  if (state.mode === 'venue-detail' && state.selectedVenue) {
    const venue = state.selectedVenue.venue
    return `Venue details opened for ${venue.kind === 'food' ? venue.name : venue.roomName}.`
  }
  if (state.mode === 'venue-search' || state.mode === 'neutral') return 'Find venue opened.'
  return 'Map context closed.'
}

// App supplies focus and navigation behavior; this component owns Explore's rendered structure.
export function ExploreContent({
  state,
  venues,
  buildings = null,
  transitIndex = null,
  sheetDetent = 'partial',
  onRestore,
  status,
  selectedRouteId = null,
  routeStopFocusRequest = null,
  onRouteStopFocusHandled,
  onRouteSelect,
  onQueryChange,
  onKindChange,
  onNavigateToVenue,
  onNavigateToBuilding,
  onSelectBuildingPart,
  onSearchFocus,
  community,
  focus: {
    panelHeadingRef,
    searchInputRef,
    detailHeadingRef,
    firstRouteCardRef,
    onFocusCapture,
    onVenueSelect,
    onBuildingSelect,
    onStopSelect,
    onBack,
    onSelectVenueSearch,
    onSelectBusRoutes,
    onFocusStop,
  },
}: ExploreContentProps) {
  const buildingIndex = buildings ?? EMPTY_BUILDING_INDEX
  const buildingLinks = useMemo(
    () => linkVenuesToBuildings(venues ?? {}, buildingIndex),
    [venues, buildingIndex],
  )
  const selectedBuilding = state.selectedBuildingId
    ? buildingIndex.byId.get(state.selectedBuildingId) ?? null
    : null
  const minimized = sheetDetent === 'collapsed'
  const communityMode = community?.active ?? false
  const explorePanelHeading = getExplorePanelHeading(state, communityMode)
  const explorePanelAnnouncement = getExplorePanelAnnouncement(state, selectedBuilding?.name, communityMode)
  const explorePanelStatus = status?.kind === 'success' ? null : status ?? null
  const showVenueSearch = !communityMode && (state.mode === 'neutral' || state.mode === 'venue-search')
  // An open waypoint has its own header, like an open room or building.
  const showsDetail = communityMode ? Boolean(community?.selectedWaypointLabel) : state.mode === 'venue-detail'
  const showExploreSegments = showVenueSearch || state.mode === 'bus-routes' || communityMode
  const contentMode = communityMode ? 'community' : state.mode
  const contentClassName = `explore-content explore-content-${contentMode}${
    showVenueSearch ? ' explore-content-venue-search' : ''
  }`

  return (
    <div className={contentClassName}>
      <div
        className="explore-content-focus-scope"
        onFocusCapture={onFocusCapture}
      >
        {showsDetail ? (
          <h2
            id="explore-content-heading"
            ref={panelHeadingRef}
            tabIndex={-1}
            className="visually-hidden"
          >
            {explorePanelHeading}
          </h2>
        ) : (
          <div className="explore-content-header">
            {showExploreSegments && (
              <SegmentedControl
                className="explore-mode-selector"
                label="Explore mode"
                options={[
                  // Bus routes leads, matching the view Explore opens on.
                  { value: 'bus-routes', label: EXPLORE_LABELS.busRoutes, focusId: 'explore-bus-routes-segment' },
                  { value: 'venue', label: EXPLORE_LABELS.venue, focusId: 'explore-venue-segment' },
                  ...(community ? [{ value: 'community', label: 'Community', focusId: 'explore-community-segment' }] : []),
                ]}
                value={communityMode ? 'community' : showVenueSearch ? 'venue' : 'bus-routes'}
                onValueChange={(mode, event) => {
                  if (mode === 'community') {
                    community?.onModeChange(true)
                    community?.onOpen()
                  } else {
                    community?.onModeChange(false)
                    if (mode === 'venue') onSelectVenueSearch()
                    else onSelectBusRoutes(event)
                  }
                }}
              />
            )}
            <h2
              id="explore-content-heading"
              ref={panelHeadingRef}
              tabIndex={-1}
              className={showExploreSegments ? 'visually-hidden' : undefined}
            >
              {explorePanelHeading}
            </h2>
          </div>
        )}

        {!communityMode && (state.mode === 'venue-search' || state.mode === 'neutral') && (
          <VenueSearch
            query={state.query}
            kind={state.kind}
            venues={venues}
            buildings={buildingIndex}
            buildingLinks={buildingLinks}
            transitIndex={transitIndex}
            minimized={minimized}
            loading={explorePanelStatus?.kind === 'loading'}
            inputRef={searchInputRef}
            onRestore={onRestore}
            onSearchFocus={onSearchFocus}
            onQueryChange={onQueryChange}
            onKindChange={onKindChange}
            onSelect={onVenueSelect}
            onBuildingSelect={onBuildingSelect}
            onStopSelect={onStopSelect}
          />
        )}

        {!communityMode && state.mode === 'venue-detail' && state.selectedVenue && (
          <VenueDetails
            venue={state.selectedVenue}
            transitIndex={transitIndex}
            buildings={buildingIndex}
            headingRef={detailHeadingRef}
            backLabel={minimized ? undefined : getVenueDetailReturnLabel(state)}
            onBack={onBack}
            onNavigateToVenue={onNavigateToVenue}
            onFocusStop={onFocusStop}
          />
        )}

        {!communityMode && state.mode === 'venue-detail' && !state.selectedVenue && selectedBuilding && (
          <BuildingDetails
            key={selectedBuilding.id}
            building={selectedBuilding}
            roomCount={buildingLinks.roomCountByBuildingId.get(selectedBuilding.id) ?? 0}
            nusmodsVenueCode={buildingLinks.nusmodsVenueCodeByBuildingId.get(selectedBuilding.id)}
            transitIndex={transitIndex}
            headingRef={detailHeadingRef}
            backLabel={minimized ? undefined : getVenueDetailReturnLabel(state)}
            onBack={onBack}
            onNavigateToBuilding={onNavigateToBuilding}
            onSelectPart={(partId) => onSelectBuildingPart?.(selectedBuilding.id, partId)}
            onFocusStop={onFocusStop}
          />
        )}

        {!communityMode && state.mode === 'bus-routes' && (
          <div
            id="explore-content-panel"
            className="navigation-panel-content explore-content-panel"
          >
            <BusRouteList
              network={transitIndex?.network ?? null}
              networkIndex={transitIndex}
              selectedRouteId={selectedRouteId}
              loading={explorePanelStatus?.kind === 'loading'}
              onRouteSelect={onRouteSelect}
              routeStopFocusRequest={routeStopFocusRequest}
              onRouteStopFocusHandled={onRouteStopFocusHandled}
              firstRouteCardRef={firstRouteCardRef}
              onFocusStop={onFocusStop}
            />
          </div>
        )}
        {communityMode && community && (
          <div id="explore-content-panel" className="navigation-panel-content explore-content-panel explore-content-community-panel">
            {community.content}
          </div>
        )}
        {explorePanelStatus && (
          <p
            className={`navigation-panel-content recipe-status-row explore-content-status explore-content-status-${explorePanelStatus.kind}${
              explorePanelStatus.kind === 'loading' ? ' visually-hidden' : ''
            }`}
            role="status"
            aria-live={explorePanelStatus.kind === 'failure' ? 'assertive' : 'polite'}
            aria-atomic="true"
          >
            {explorePanelStatus.message}
          </p>
        )}
        {minimized && explorePanelStatus?.kind === 'failure' && (
          <span
            className="explore-content-failure-indicator"
            role="img"
            aria-label={`Map data unavailable: ${explorePanelStatus.message}`}
          >
            !
          </span>
        )}
        {explorePanelAnnouncement && (
          <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
            {explorePanelAnnouncement}
          </p>
        )}
      </div>
    </div>
  )
}
