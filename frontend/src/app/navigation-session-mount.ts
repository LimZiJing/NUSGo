import type { LoadedTransitData, LoadedVenueData } from './contracts/data'
import type { LocationTracker } from './contracts/location'
import type { MapSession, MapSessionOptions } from './contracts/map'
import type { MapViewportInsets } from './contracts/map'
import type { BusRouteGeometry, ShuttleVehiclePosition } from '@nusgo/shared'
import type { CommunityWaypoint } from '@nusgo/shared/waypoints/community'
import type { JourneyPlanningClient } from '../infrastructure/pathfinding/client.ts'
import type {
  NavigationSession,
  NavigationSessionDependencies,
} from './navigation-session'

export interface NavigationSessionMountDependencies {
  readonly createMapSession: (options: MapSessionOptions) => MapSession
  readonly createNavigationSession: (
    dependencies: NavigationSessionDependencies,
  ) => NavigationSession
  readonly loadVenues: (signal: AbortSignal) => Promise<LoadedVenueData>
  readonly loadTransit: (signal: AbortSignal) => Promise<LoadedTransitData>
  readonly loadTransitGeometry?: (network: import('@nusgo/shared/transit/types').TransitNetwork, signal: AbortSignal) => Promise<BusRouteGeometry>
  readonly pathfinder: JourneyPlanningClient
  readonly locationTracker: LocationTracker
  readonly onStopSelected?: (stopId: string) => boolean
  readonly onStopDetailsSelected?: (stopId: string) => void
  readonly onMapStopInteraction?: (stopId: string) => void
  readonly onMapStopDestinationSet?: (stopId: string) => void
  readonly onMapJourneyOptionSelected?: (candidateKey: string) => void
  readonly onBasemapUnavailable?: MapSessionOptions['onBasemapUnavailable']
  readonly onMapCenterChange?: MapSessionOptions['onMapCenterChange']
  readonly liveBusRouteMatching?: MapSessionOptions['liveBusRouteMatching']
  readonly onMapMovingChange?: MapSessionOptions['onMapMovingChange']
}

export interface NavigationSessionMount {
  readonly session: NavigationSession
  dispose(): void
}

export function createNavigationSessionMount(
  container: HTMLElement,
  dependencies: NavigationSessionMountDependencies,
): NavigationSessionMount {
  let session: NavigationSession | null = null
  const map = dependencies.createMapSession({
    container,
    onMapError: (error) => session?.reportMapError(error),
    onEmptyMapClick: (coordinate) => session?.handleMapClick(coordinate),
    onStopSelected: dependencies.onStopSelected,
    onStopDetailsSelected: dependencies.onStopDetailsSelected,
    onJourneyOptionSelected: (candidateKey) => {
      if (!session) return
      const isDisplayed = session.getState().path.displayedCandidates.some(({ candidateKey: key }) => (
        key === candidateKey
      ))
      if (!isDisplayed) return
      session.selectJourneyOption(candidateKey)
      dependencies.onMapJourneyOptionSelected?.(candidateKey)
    },
    onMapCenterChange: dependencies.onMapCenterChange,
    onMapMovingChange: dependencies.onMapMovingChange,
    onBasemapUnavailable: dependencies.onBasemapUnavailable,
    liveBusRouteMatching: dependencies.liveBusRouteMatching,
  })
  session = dependencies.createNavigationSession({
    map,
    loadVenues: dependencies.loadVenues,
    loadTransit: dependencies.loadTransit,
    loadTransitGeometry: dependencies.loadTransitGeometry,
    pathfinder: dependencies.pathfinder,
    locationTracker: dependencies.locationTracker,
    onMapStopInteraction: dependencies.onMapStopInteraction,
    onMapStopDestinationSet: dependencies.onMapStopDestinationSet,
  })

  const controller = new AbortController()
  void session.start(controller.signal).catch((error: unknown) => {
    if (error instanceof Error && error.name === 'AbortError') return
    console.error('Navigation session startup failed:', error)
    try {
      session?.reportStartupFailure()
    } catch (reportError) {
      console.error('Navigation session startup failure state update failed:', reportError)
    }
  })

  return {
    session,
    dispose() {
      controller.abort()
      session?.dispose()
      session = null
    },
  }
}

export interface NavigationSessionCommands {
  readonly swapTripEndpoints: () => void
  readonly selectOriginEndpoint: (
    endpoint: Parameters<NavigationSession['setTripEndpoint']>[1],
  ) => void
  readonly setPersonalWaypointCollection: (
    waypoints: Parameters<NavigationSession['setPersonalWaypointCollection']>[0],
  ) => void
  readonly clearOriginEndpoint: () => void
  readonly selectDestinationEndpoint: (
    endpoint: Parameters<NavigationSession['setTripEndpoint']>[1],
  ) => void
  readonly navigateToEndpoint: (
    endpoint: Parameters<NavigationSession['navigateTo']>[0],
  ) => void
  readonly clearDestinationEndpoint: () => void
  readonly clearTrip: () => void
  readonly searchPaths: () => void
  readonly selectJourneyOption: (candidateKey: string) => void
  readonly setExploreQuery: (query: string) => void
  readonly setExploreKind: (kind: Parameters<NavigationSession['setExploreKind']>[0]) => void
  readonly selectVenue: (result: Parameters<NavigationSession['selectVenue']>[0]) => void
  readonly selectBuilding: (buildingId: string) => void
  readonly selectBuildingPart: (buildingId: string, partId: string | null) => void
  readonly clearVenueSelection: () => void
  readonly back: () => void
  readonly closeToRoot: () => void
  readonly escape: () => void
  readonly enterMobileRoutes: () => void
  readonly suspendMobileRoutes: () => void
  readonly leaveMobileRoutes: () => void
  readonly deselectMobileRoute: () => void
  readonly selectMobileRoute: (routeId: string) => void
  readonly focusStop: (stopId: string) => void
  readonly focusStopInStopsTab: (stopId: string) => void
  readonly clearStopsPin: () => void
  readonly focusCurrentLocationIfKnown: () => void
  readonly refitExploreTarget: () => void
  readonly setStopsPinVisible: (visible: boolean) => void
  readonly setNearbyStopHighlight: (stopIds: readonly string[]) => void
  readonly setPlanLayersVisible: (visible: boolean) => void
  readonly setLiveVehicles: (vehicles: readonly ShuttleVehiclePosition[], visible: boolean) => void
  readonly enableLocationTracking: () => void
  readonly locateUser: () => void
  readonly useCurrentLocationForOrigin: () => void
  readonly cancelOriginLocationRequest: () => void
  readonly hideLocationMarker: () => void
  readonly showLocationMarker: () => void
  readonly setViewportInsets: (insets: MapViewportInsets) => void
  readonly setPresentationBottomInset: (bottom: number | null) => void
  readonly setVisibleCenterZoom: (enabled: boolean) => void
  readonly setWaypointPlacement: (
    coordinate: Parameters<NavigationSession['setWaypointPlacement']>[0],
    editable: boolean,
    onChange: Parameters<NavigationSession['setWaypointPlacement']>[2],
  ) => void
  readonly setPersonalWaypoints: (
    waypoints: Parameters<NavigationSession['setPersonalWaypoints']>[0],
    visible: boolean,
    onSelect: Parameters<NavigationSession['setPersonalWaypoints']>[2],
  ) => void
  readonly setCommunityWaypoints: (
    waypoints: readonly CommunityWaypoint[],
    onSelect: (waypointId: string, trigger: HTMLButtonElement) => void,
  ) => void
  readonly focusPersonalWaypoint: (
    waypoint: Parameters<NavigationSession['focusPersonalWaypoint']>[0],
  ) => void
  readonly focusCommunityWaypoint: (waypoint: CommunityWaypoint) => void
  readonly panToCoordinate: (
    coordinate: Parameters<NavigationSession['panToCoordinate']>[0],
  ) => void
  readonly dismissStopPopup: () => boolean
  readonly dismissMapPopup: () => boolean
  readonly zoomIn: () => void
  readonly zoomOut: () => void
  readonly resetNorth: () => void
  readonly fitJourneyRoutes: () => void
  readonly fitSelectedJourney: () => void
  readonly resetView: () => void
}

function createNavigationSessionCommands(
  session: NavigationSession | null,
): NavigationSessionCommands {
  return {
    swapTripEndpoints: () => session?.swapTripEndpoints(),
    selectOriginEndpoint: (endpoint) => session?.setTripEndpoint('origin', endpoint),
    setPersonalWaypointCollection: (waypoints) => session?.setPersonalWaypointCollection(waypoints),
    clearOriginEndpoint: () => session?.clearTripEndpoint('origin'),
    selectDestinationEndpoint: (endpoint) => session?.setTripEndpoint('destination', endpoint),
    navigateToEndpoint: (endpoint) => session?.navigateTo(endpoint),
    clearDestinationEndpoint: () => session?.clearTripEndpoint('destination'),
    clearTrip: () => session?.clearTrip(),
    searchPaths: () => session?.searchPaths(),
    selectJourneyOption: (candidateKey) => session?.selectJourneyOption(candidateKey),
    setExploreQuery: (query) => session?.setExploreQuery(query),
    setExploreKind: (kind) => session?.setExploreKind(kind),
    selectVenue: (result) => session?.selectVenue(result),
    selectBuilding: (buildingId) => session?.selectBuilding(buildingId),
    selectBuildingPart: (buildingId, partId) => session?.selectBuildingPart(buildingId, partId),
    clearVenueSelection: () => session?.clearVenueSelection(),
    back: () => session?.back(),
    closeToRoot: () => session?.closeToRoot(),
    escape: () => session?.escape(),
    enterMobileRoutes: () => session?.enterMobileRoutes(),
    suspendMobileRoutes: () => session?.suspendMobileRoutes(),
    leaveMobileRoutes: () => session?.leaveMobileRoutes(),
    deselectMobileRoute: () => session?.deselectMobileRoute(),
    selectMobileRoute: (routeId) => session?.selectMobileRoute(routeId),
    focusStop: (stopId) => session?.focusStop(stopId),
    focusStopInStopsTab: (stopId) => session?.focusStopInStopsTab(stopId),
    clearStopsPin: () => session?.clearStopsPin(),
    focusCurrentLocationIfKnown: () => session?.focusCurrentLocationIfKnown(),
    refitExploreTarget: () => session?.refitExploreTarget(),
    setStopsPinVisible: (visible) => session?.setStopsPinVisible(visible),
    setNearbyStopHighlight: (stopIds) => session?.setNearbyStopHighlight(stopIds),
    setPlanLayersVisible: (visible) => session?.setPlanLayersVisible(visible),
    setLiveVehicles: (vehicles, visible) => session?.setLiveVehicles(vehicles, visible),
    enableLocationTracking: () => session?.enableLocationTracking(),
    locateUser: () => session?.locateUser(),
    useCurrentLocationForOrigin: () => session?.useCurrentLocationForOrigin(),
    cancelOriginLocationRequest: () => session?.cancelOriginLocationRequest(),
    hideLocationMarker: () => session?.hideLocationMarker(),
    showLocationMarker: () => session?.showLocationMarker(),
    setViewportInsets: (insets) => session?.setViewportInsets(insets),
    setPresentationBottomInset: (bottom) => session?.setPresentationBottomInset(bottom),
    setVisibleCenterZoom: (enabled) => session?.setVisibleCenterZoom(enabled),
    setWaypointPlacement: (coordinate, editable, onChange) => (
      session?.setWaypointPlacement(coordinate, editable, onChange)
    ),
    setPersonalWaypoints: (waypoints, visible, onSelect) => (
      session?.setPersonalWaypoints(waypoints, visible, onSelect)
    ),
    setCommunityWaypoints: (waypoints, onSelect) => (
      session?.setCommunityWaypoints(waypoints, onSelect)
    ),
    focusPersonalWaypoint: (waypoint) => session?.focusPersonalWaypoint(waypoint),
    focusCommunityWaypoint: (waypoint) => session?.focusCommunityWaypoint(waypoint),
    panToCoordinate: (coordinate) => session?.panToCoordinate(coordinate),
    dismissStopPopup: () => session?.dismissStopPopup() ?? false,
    dismissMapPopup: () => session?.dismissMapPopup() ?? false,
    zoomIn: () => session?.zoomIn(),
    zoomOut: () => session?.zoomOut(),
    resetNorth: () => session?.resetNorth(),
    fitJourneyRoutes: () => session?.fitJourneyRoutes(),
    fitSelectedJourney: () => session?.fitSelectedJourney(),
    resetView: () => session?.resetView(),
  }
}

export function createNavigationSessionCommandAdapter(): (
  session: NavigationSession | null,
) => NavigationSessionCommands {
  let initialized = false
  let currentSession: NavigationSession | null = null
  let currentCommands: NavigationSessionCommands

  return (session) => {
    if (initialized && session === currentSession) return currentCommands
    initialized = true
    currentSession = session
    currentCommands = createNavigationSessionCommands(session)
    return currentCommands
  }
}
