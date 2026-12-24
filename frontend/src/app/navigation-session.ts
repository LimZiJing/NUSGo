import { createInitialExploreState, type ExploreState } from '../features/explore/state/explore-state'
import { selectDisplayedJourneyOptions } from '../features/plan/data/displayed-journey-options'
import type { ExploreSearchKind } from '../domain/venue/explore-search'
import type { TransitIndex } from '../domain/transit'
import { deriveBusRouteOverlapMap } from '../domain/transit/overlap'
import {
  clearTripEndpoint,
  createCurrentLocationTripEndpoint,
  createEmptyTripRequest,
  getTripEndpointKey,
  setTripEndpoint,
  swapTripEndpoints,
} from '../domain/trip/endpoints'
import type { TripEndpoint, TripEndpointRole, TripRequest } from '../domain/trip/types'
import type { PersonalWaypoint } from '../domain/waypoints/personal/personal-waypoint'
import type { CommunityWaypoint } from '@nusgo/shared/waypoints/community'
import { reconcilePersonalWaypointEndpoints } from '../domain/trip/personal-waypoint-endpoints'
import type { VenueSearchResult } from '../domain/venue/search'
import type { BuildingIndex } from '../domain/venue/building-index'
import type { VenueMap } from '@nusgo/shared/venue/types'
import type { ShuttleVehiclePosition } from '@nusgo/shared'
import type { BusRouteGeometry, TransitNetwork } from '@nusgo/shared/transit/types'
import type { JourneyPlanningClient } from '../infrastructure/pathfinding/client.ts'
import {
  createInitialResourceStatus,
  deriveResourceStatus,
  markTransitFailed,
  markTransitLoaded,
  markVenueFailed,
  markVenueLoaded,
  type ResourceStatusState,
} from './resource-status'
import { reconcileRouteSelection } from './bus-route-selection'
import { createNavigationSessionStartup } from './navigation-session-startup'
import type { LoadedTransitData, LoadedVenueData } from './contracts/data'
import type { LocationTracker } from './contracts/location'
import type { MapCoordinate, MapJourneyOption, MapSession, MapViewportInsets } from './contracts/map'
import {
  INITIAL_LOCATION_TRACKING_STATE,
  isLocationRequestFailure,
  type LocationTrackingState,
} from '../domain/location/types'
import { isValidLocationCoordinates } from '../domain/location/coordinates'
import {
  createInitialJourneyState,
  createJourneyStateWithStatus,
  type JourneyState,
} from './journey-state'
import { getLocationControlTarget, getResetTarget } from './map-camera'
import { createNavigationSessionResourceLoading } from './navigation-session-loading'
import { canonicalizeTripEndpoint, isTripEndpointRole } from './navigation-session-validation'
import { freezeNavigationSessionSnapshot } from './navigation-session-snapshot'
import {
  createNavigationSessionPanelTransitions,
  createNavigationSessionTransitionQueue,
} from './navigation-session-transitions'

/** Long enough for the first screen's own data and map tiles to go first. */
const GEOMETRY_PRELOAD_DELAY_MS = 2_000
const STARTUP_FAILURE_STATUS = 'Unable to start map navigation'
const EMPTY_ROUTE_OVERLAP: ReadonlySet<string> = new Set()

export interface NavigationSessionStartupFailure {
  readonly message: string
}

export interface NavigationSessionState {
  readonly venues: VenueMap | null
  readonly buildings: BuildingIndex | null
  readonly transitIndex: TransitIndex | null
  readonly selectedRouteId: string | null
  readonly selectedRouteColor: string | null
  readonly rememberedMobileRouteId: string | null
  readonly exploreState: ExploreState
  readonly tripRequest: TripRequest
  readonly path: JourneyState
  readonly location: LocationTrackingState
  readonly originLocationRequest: OriginLocationRequestState
  readonly locationMarkerVisible: boolean
  readonly resourceStatus: ResourceStatusState
  readonly mapError: string | null
  readonly startupFailure: NavigationSessionStartupFailure | null
  readonly status: string
}

export interface OriginLocationRequestState {
  readonly status: 'idle' | 'requesting' | 'error'
  readonly error: string | null
}

const INITIAL_ORIGIN_LOCATION_REQUEST_STATE: OriginLocationRequestState = Object.freeze({
  status: 'idle',
  error: null,
})

export interface NavigationSessionDependencies {
  readonly map: MapSession
  readonly loadVenues: (signal: AbortSignal) => Promise<LoadedVenueData>
  readonly loadTransit: (signal: AbortSignal) => Promise<LoadedTransitData>
  /** Loads and validates route geometry on demand; omitted only by eager test doubles. */
  readonly loadTransitGeometry?: (
    network: TransitNetwork,
    signal: AbortSignal,
  ) => Promise<BusRouteGeometry>
  readonly pathfinder?: JourneyPlanningClient
  readonly locationTracker: LocationTracker
  readonly onMapStopInteraction?: (stopId: string) => void
  readonly onMapStopDestinationSet?: (stopId: string) => void
}

export type NavigationSessionListener = () => void

export interface NavigationSession {
  getState(): NavigationSessionState
  subscribe(listener: NavigationSessionListener): () => void
  start(signal: AbortSignal): Promise<void>
  enterMobileRoutes(): void
  suspendMobileRoutes(): void
  leaveMobileRoutes(): void
  /** Clears the selected route while keeping the Bus routes list active, as browser Back to Explore does. */
  deselectMobileRoute(): void
  selectMobileRoute(routeId: string): void
  focusStop(stopId: string): void
  focusStopInStopsTab(stopId: string): void
  clearStopsPin(): void
  /** Recentres on the latest known device fix without prompting for permission; no-op without a fix. */
  focusCurrentLocationIfKnown(): void
  /** Refits the active Explore target (selected venue/building or the selected route) with the current insets. */
  refitExploreTarget(): void
  setStopsPinVisible(visible: boolean): void
  setNearbyStopHighlight(stopIds: readonly string[]): void
  setPlanLayersVisible(visible: boolean): void
  setLiveVehicles(vehicles: readonly ShuttleVehiclePosition[], visible: boolean): void
  enableLocationTracking(): void
  disableLocationTracking(): void
  locateUser(): void
  useCurrentLocationForOrigin(): void
  cancelOriginLocationRequest(): void
  hideLocationMarker(): void
  showLocationMarker(): void
  setTripEndpoint(role: TripEndpointRole, endpoint: TripEndpoint): void
  setPersonalWaypointCollection(waypoints: readonly PersonalWaypoint[] | null): void
  navigateTo(destination: TripEndpoint): void
  clearTripEndpoint(role: TripEndpointRole): void
  swapTripEndpoints(): void
  clearTrip(): void
  searchPaths(): void
  replanPath(): void
  selectJourneyOption(candidateKey: string): void
  setExploreQuery(query: string): void
  setExploreKind(kind: ExploreSearchKind | null): void
  selectVenue(result: VenueSearchResult): void
  selectBuilding(buildingId: string): void
  selectBuildingPart(buildingId: string, partId: string | null): void
  clearVenueSelection(): void
  reportStartupFailure(): void
  back(): void
  escape(): void
  closeToRoot(): void
  handleMapClick(coordinate: MapCoordinate): void
  setViewportInsets(insets: MapViewportInsets): void
  setPresentationBottomInset(bottom: number | null): void
  setVisibleCenterZoom(enabled: boolean): void
  setWaypointPlacement(
    coordinate: MapCoordinate | null,
    editable: boolean,
    onChange: (coordinate: MapCoordinate) => void,
  ): void
  setPersonalWaypoints(
    waypoints: readonly PersonalWaypoint[],
    visible: boolean,
    onSelect: (waypointId: string, trigger: HTMLButtonElement) => void,
  ): void
  setCommunityWaypoints(
    waypoints: readonly CommunityWaypoint[],
    onSelect: (waypointId: string, trigger: HTMLButtonElement) => void,
  ): void
  focusPersonalWaypoint(waypoint: PersonalWaypoint): void
  focusCommunityWaypoint(waypoint: CommunityWaypoint): void
  panToCoordinate(coordinate: MapCoordinate): void
  dismissStopPopup(): boolean
  dismissMapPopup(): boolean
  zoomIn(): void
  zoomOut(): void
  resetNorth(): void
  fitJourneyRoutes(): void
  fitSelectedJourney(): void
  resetView(): void
  reportMapError(error: unknown): void
  dispose(): void
}

export function createInitialNavigationSessionState(
  location: LocationTrackingState = INITIAL_LOCATION_TRACKING_STATE,
): NavigationSessionState {
  return freezeNavigationSessionSnapshot({
    venues: null,
    buildings: null,
    transitIndex: null,
    selectedRouteId: null,
    selectedRouteColor: null,
    rememberedMobileRouteId: null,
    exploreState: createInitialExploreState(),
    tripRequest: createEmptyTripRequest(),
    path: createInitialJourneyState(),
    location,
    originLocationRequest: INITIAL_ORIGIN_LOCATION_REQUEST_STATE,
    locationMarkerVisible: true,
    resourceStatus: createInitialResourceStatus(),
    mapError: null,
    startupFailure: null,
    status: 'Loading map data…',
  })
}

function getTransitFailureMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'TransitValidationError') {
    return `Transit route data validation failed: ${error.message}`
  }
  return 'Unable to load bus route data'
}

export function createNavigationSession(
  dependencies: NavigationSessionDependencies,
): NavigationSession {
  let state = createInitialNavigationSessionState(dependencies.locationTracker.getState())
  let transitIndex: TransitIndex | null = null
  let transitData: LoadedTransitData | null = null
  let routeOverlapMap: ReadonlyMap<string, ReadonlySet<string>> = new globalThis.Map()
  let geometryLoadController: AbortController | null = null
  let geometryLoadPromise: Promise<void> | null = null
  let geometryFailed = false
  let geometryRequested = false
  let geometryPreloadTimer: ReturnType<typeof setTimeout> | null = null
  let disposed = false
  let mobileRoutesActive = false
  let liveVehiclesVisible = false
  let locationFocusRequested = false
  const startup = createNavigationSessionStartup()
  const listeners = new Set<NavigationSessionListener>()
  const transitionQueue = createNavigationSessionTransitionQueue(() => disposed)
  const enqueueTransition = transitionQueue.enqueue

  let startupFailureReported = false
  let viewportInsets: MapViewportInsets = { top: 0, right: 0, bottom: 0, left: 0 }
  let journeyPlanningAbortController: AbortController | null = null
  let journeyPlanningRequestId = 0
  let journeyPlanningRequested = false
  let personalWaypointsById: ReadonlyMap<string, PersonalWaypoint> | null = null
  let originLocationRequestId = 0
  // Request id of an origin capture waiting for the first valid tracking fix.
  let pendingOriginCaptureId: number | null = null
  const getStatus = (
    resourceStatus: ResourceStatusState = state.resourceStatus,
    mapError: string | null = state.mapError,
  ): string => {
    if (startupFailureReported) return STARTUP_FAILURE_STATUS
    const resourceStatusMessage = deriveResourceStatus(resourceStatus)
    return mapError
      ? `${mapError}; ${resourceStatusMessage}`
      : resourceStatusMessage
  }

  const publishSnapshot = (nextState: NavigationSessionState): void => {
    if (disposed) return
    state = nextState
    const listenerSnapshot = [...listeners]
    for (const listener of listenerSnapshot) {
      if (disposed) return
      listener()
    }
  }

  const publish = (nextState: NavigationSessionState): void => {
    publishSnapshot(freezeNavigationSessionSnapshot(nextState))
  }

  const publishStartupFailure = (): void => {
    if (disposed) return
    state = freezeNavigationSessionSnapshot({
      ...state,
      startupFailure: { message: STARTUP_FAILURE_STATUS },
      status: STARTUP_FAILURE_STATUS,
    })
    const listenerSnapshot = [...listeners]
    for (const listener of listenerSnapshot) {
      if (disposed) return
      try {
        listener()
      } catch (error) {
        console.error('Navigation session startup failure listener failed:', error)
      }
    }
  }

  const updateState = (patch: Partial<NavigationSessionState>): void => {
    const nextState = { ...state, ...patch }
    if ('resourceStatus' in patch || 'mapError' in patch) {
      nextState.status = getStatus(nextState.resourceStatus, nextState.mapError)
    }
    publish(nextState)
  }

  const unsubscribeLocation = dependencies.locationTracker.subscribe(() => {
    if (disposed) return
    const location = dependencies.locationTracker.getState()
    dependencies.map.setCurrentLocation(location.latestFix, state.locationMarkerVisible)
    if (locationFocusRequested && location.latestFix) {
      locationFocusRequested = false
      dependencies.map.focusCurrentLocation(location.latestFix)
    }
    updateState({ location })
    handlePendingOriginCapture(location)
  })

  dependencies.map.setCurrentLocation(state.location.latestFix, state.locationMarkerVisible)

  const cancelJourneyPlanning = (): void => {
    journeyPlanningRequestId += 1
    journeyPlanningAbortController?.abort()
    journeyPlanningAbortController = null
  }

  const resetJourney = (): void => {
    cancelJourneyPlanning()
    dependencies.map.setJourneyOptions([], null)
    if (
      state.path.status !== 'idle' ||
      state.path.path !== null ||
      state.path.selectedCandidateKey !== null ||
      state.path.error !== null
    ) {
      updateState({ path: createInitialJourneyState() })
    }
  }

  const invalidateOriginLocationRequest = (): void => {
    originLocationRequestId += 1
    pendingOriginCaptureId = null
  }

  const cancelOriginLocationRequest = (): void => {
    invalidateOriginLocationRequest()
    if (
      state.originLocationRequest.status !== 'idle' ||
      state.originLocationRequest.error !== null
    ) {
      updateState({ originLocationRequest: INITIAL_ORIGIN_LOCATION_REQUEST_STATE })
    }
  }

  const getOriginLocationRequestError = (error: unknown): string => {
    const status = isLocationRequestFailure(error) ? error.status : 'unavailable'
    switch (status) {
      case 'denied':
        return 'Location is off. Allow access to use it.'
      case 'timeout':
        return 'Location timed out. Try again.'
      case 'invalid':
        return 'Location was invalid. Try again.'
      default:
        return 'Location is unavailable. Try again.'
    }
  }

  const setOriginLocationRequestError = (requestId: number, error: unknown): void => {
    if (disposed || requestId !== originLocationRequestId) return
    updateState({
      originLocationRequest: {
        status: 'error',
        error: getOriginLocationRequestError(error),
      },
    })
  }

  const applyCurrentLocationOrigin = (
    requestId: number,
    fix: LocationTrackingState['latestFix'],
  ): void => {
    if (disposed || requestId !== originLocationRequestId) return

    const origin = fix === null ? null : createCurrentLocationTripEndpoint(fix)
    if (origin === null) {
      setOriginLocationRequestError(requestId, { status: 'invalid' })
      return
    }

    updateTripRequest(setTripEndpoint(
      state.tripRequest,
      'origin',
      origin,
    ))
  }

  // Captures the origin from the first tracking fix only; later fixes leave the origin alone.
  const handlePendingOriginCapture = (location: LocationTrackingState): void => {
    const requestId = pendingOriginCaptureId
    if (requestId === null || requestId !== originLocationRequestId) return

    if (location.status === 'tracking') {
      pendingOriginCaptureId = null
      const fix = location.latestFix
      enqueueTransition(() => applyCurrentLocationOrigin(requestId, fix))
      return
    }

    if (
      location.status === 'denied' ||
      location.status === 'timeout' ||
      location.status === 'unavailable'
    ) {
      pendingOriginCaptureId = null
      setOriginLocationRequestError(requestId, { status: location.status })
    }
  }

  // Re-captures a Current location origin from the latest fix so a new search starts where the
  // user is now. Returns false when no fresh fix exists, leaving the earlier origin in place.
  const refreshCurrentLocationOrigin = (): boolean => {
    const origin = state.tripRequest.origin
    if (origin?.kind !== 'current-location') return true

    const location = state.location
    const refreshed = location.status === 'tracking' && location.latestFix !== null
      ? createCurrentLocationTripEndpoint(location.latestFix)
      : null
    if (refreshed === null) return false

    if (getTripEndpointKey(refreshed) !== getTripEndpointKey(origin)) {
      updateTripRequest(setTripEndpoint(state.tripRequest, 'origin', refreshed))
    }
    return true
  }

  const requestJourneyPlanning = (): void => {
    if (!journeyPlanningRequested || journeyPlanningAbortController) return
    const pathfinder = dependencies.pathfinder

    if (
      !pathfinder ||
      !state.tripRequest.origin ||
      !state.tripRequest.destination ||
      !state.venues ||
      !transitData
    ) {
      return
    }

    const requestId = journeyPlanningRequestId
    const controller = new AbortController()
    journeyPlanningAbortController = controller
    const request = {
      origin: state.tripRequest.origin,
      destination: state.tripRequest.destination,
    }
    dependencies.map.setJourneyOptions([], null)
    updateState({
      path: createJourneyStateWithStatus('loading'),
    })

    void pathfinder(request, { signal: controller.signal }).then(
      (planningResult) => {
        if (disposed || controller.signal.aborted || requestId !== journeyPlanningRequestId) return
        const candidates = planningResult.outcome === 'paths' ? planningResult.candidates : []
        const displayedCandidates = selectDisplayedJourneyOptions(candidates)
        const recommended = displayedCandidates[0] ?? null
        enqueueTransition(() => {
          if (disposed || controller.signal.aborted || requestId !== journeyPlanningRequestId) return
          journeyPlanningAbortController = null
          const displayedOptions: readonly MapJourneyOption[] = displayedCandidates.map((candidate) => ({
            candidateKey: candidate.candidateKey,
            path: candidate.path,
          }))
          dependencies.map.setJourneyOptions(
            displayedOptions,
            recommended?.candidateKey ?? null,
            recommended !== null,
          )
          updateState({
            path: recommended
              ? {
                  status: 'ready',
                  path: recommended.path,
                  candidates,
                  displayedCandidates,
                  selectedCandidateKey: recommended.candidateKey,
                  error: null,
                  noPathReason: null,
                  nextStartLabel: null,
                }
              : {
                  ...createJourneyStateWithStatus('no-route'),
                  error: planningResult.outcome === 'no-path' ? planningResult.message ?? null : null,
                  noPathReason: planningResult.outcome === 'no-path' ? planningResult.reason ?? null : null,
                  nextStartLabel: planningResult.outcome === 'no-path' ? planningResult.nextStartLabel ?? null : null,
                },
          })
        })
      },
      (error: unknown) => {
        if (disposed || controller.signal.aborted || requestId !== journeyPlanningRequestId) return
        enqueueTransition(() => {
          if (disposed || controller.signal.aborted || requestId !== journeyPlanningRequestId) return
          journeyPlanningAbortController = null
          dependencies.map.setJourneyOptions([], null)
          updateState({
            path: {
              status: 'failed',
              path: null,
              candidates: [],
              displayedCandidates: [],
              selectedCandidateKey: null,
              error: 'Unable to plan journey',
              noPathReason: null,
              nextStartLabel: null,
            },
          })
          console.error('Journey planning failed:', error)
        })
      },
    )
  }

  const syncTripRequest = (
    request: TripRequest,
    venues: VenueMap,
    nextTransitIndex: TransitIndex | null,
    buildings: BuildingIndex | null,
  ): void => {
    dependencies.map.setTripRequest(
      request,
      venues,
      nextTransitIndex,
      buildings,
    )
  }

  const updateTripRequest = (
    request: TripRequest,
    patch: Partial<NavigationSessionState> = {},
  ): void => {
    if (disposed) return
    invalidateOriginLocationRequest()
    journeyPlanningRequested = false
    cancelJourneyPlanning()
    dependencies.map.setJourneyOptions([], null)
    const nextState = freezeNavigationSessionSnapshot({
      ...state,
      ...patch,
      tripRequest: request,
      path: createInitialJourneyState(),
      originLocationRequest: INITIAL_ORIGIN_LOCATION_REQUEST_STATE,
    })
    syncTripRequest(nextState.tripRequest, state.venues ?? {}, transitIndex, state.buildings)
    publishSnapshot(nextState)
  }

  const setTripEndpointCommand = (role: TripEndpointRole, endpoint: TripEndpoint): void => {
    const canonicalEndpoint = canonicalizeTripEndpoint(
      endpoint,
      state.venues,
      transitIndex,
      state.buildings,
      personalWaypointsById,
    )
    if (
      disposed ||
      !isTripEndpointRole(role) ||
      canonicalEndpoint === null
    ) return
    enqueueTransition(() => {
      if (disposed) return
      updateTripRequest(setTripEndpoint(state.tripRequest, role, canonicalEndpoint))
    })
  }

  const handleVenueLoad = (data: LoadedVenueData): void => {
    const resourceStatus = markVenueLoaded(state.resourceStatus, data.venueCount)
    const buildings = data.buildings ?? null
    syncTripRequest(state.tripRequest, data.venues, transitIndex, buildings)
    updateState({ venues: data.venues, buildings, resourceStatus })
    dependencies.map.setBuildingLabels(buildings?.entries ?? [])
    requestJourneyPlanning()
  }

  const handleTransitGeometryLoaded = (geometry: BusRouteGeometry): void => {
    if (disposed || !transitIndex || !transitData) return
    const nextRouteOverlapMap = deriveBusRouteOverlapMap(geometry)
    const reconciledSelection = reconcileRouteSelection(
      transitIndex,
      state.selectedRouteId,
      nextRouteOverlapMap,
    )
    transitData = { ...transitData, geometry }
    routeOverlapMap = nextRouteOverlapMap
    try {
      dependencies.map.setTransitGeometry(geometry)
      dependencies.map.setRouteSelection(reconciledSelection, true)
      syncTripRequest(state.tripRequest, state.venues ?? {}, transitIndex, state.buildings)
    } catch (error) {
      markTransitGeometryFailed(error)
      return
    }
    updateState({
      selectedRouteId: reconciledSelection.route?.id ?? null,
      selectedRouteColor: reconciledSelection.route?.color ?? null,
    })
  }

  const markTransitGeometryFailed = (error: unknown): void => {
    geometryFailed = true
    geometryLoadController = null
    geometryLoadPromise = null
    transitData = transitData ? { ...transitData, geometry: null } : null
    routeOverlapMap = new globalThis.Map()
    if (state.selectedRouteId !== null) {
      dependencies.map.setRouteSelection({ route: null, overlappingRouteIds: EMPTY_ROUTE_OVERLAP }, false)
    }
    updateState({
      selectedRouteId: null,
      selectedRouteColor: null,
      resourceStatus: markTransitFailed(state.resourceStatus, getTransitFailureMessage(error)),
    })
    console.error(error)
  }

  const cancelGeometryPreload = (): void => {
    if (geometryPreloadTimer !== null) clearTimeout(geometryPreloadTimer)
    geometryPreloadTimer = null
  }

  // Bus route geometry is large, so startup leaves it out. Explore bus routes or a selected route
  // loads it at once, and failure then keeps route presentation closed. Otherwise a preload adds the
  // map's route lines once the first screen has settled, and its failure stays silent and retryable.
  const ensureTransitGeometry = (preload = false): void => {
    if (!preload) {
      geometryRequested = true
      cancelGeometryPreload()
    }
    if (disposed || geometryFailed || geometryLoadPromise || !transitIndex || !transitData) return
    if (transitData.geometry !== null) return
    const loadGeometry = dependencies.loadTransitGeometry
    if (!loadGeometry) {
      enqueueTransition(() => {
        if (!disposed) markTransitGeometryFailed(new Error('Bus route geometry loader unavailable'))
      })
      return
    }
    const controller = new AbortController()
    geometryLoadController = controller
    const network = transitIndex.network
    let geometryPromise: Promise<BusRouteGeometry>
    try {
      geometryPromise = loadGeometry(network, controller.signal)
    } catch (error) {
      geometryLoadController = null
      enqueueTransition(() => {
        if (!disposed) markTransitGeometryFailed(error)
      })
      return
    }
    geometryLoadPromise = geometryPromise
      .then((geometry) => {
        if (disposed || controller.signal.aborted) return
        enqueueTransition(() => {
          if (disposed || controller.signal.aborted) return
          geometryLoadController = null
          geometryLoadPromise = null
          handleTransitGeometryLoaded(geometry)
        })
      }, (error: unknown) => {
        if (disposed || controller.signal.aborted) return
        if (error instanceof Error && error.name === 'AbortError') return
        enqueueTransition(() => {
          if (disposed || controller.signal.aborted) return
          if (!geometryRequested) {
            geometryLoadController = null
            geometryLoadPromise = null
            return
          }
          markTransitGeometryFailed(error)
        })
      })
  }

  const handleTransitLoad = (data: LoadedTransitData): void => {
    cancelGeometryPreload()
    geometryLoadController?.abort()
    geometryLoadController = null
    geometryLoadPromise = null
    geometryFailed = false
    geometryRequested = false
    const nextRouteOverlapMap = data.geometry
      ? deriveBusRouteOverlapMap(data.geometry)
      : new globalThis.Map<string, ReadonlySet<string>>()
    const reconciledSelection = reconcileRouteSelection(
      data.index,
      state.selectedRouteId,
      nextRouteOverlapMap,
    )

    const previousTransitIndex = transitIndex
    const previousRouteOverlapMap = routeOverlapMap
    const previousTransitData = transitData
    transitIndex = data.index
    transitData = data
    routeOverlapMap = nextRouteOverlapMap
    try {
      dependencies.map.loadTransitData(
        data,
        reconciledSelection,
        (role, endpoint) => {
          setTripEndpointCommand(role, endpoint)
          if (endpoint.kind !== 'stop') return
          if (role === 'destination') {
            dependencies.onMapStopDestinationSet?.(endpoint.id)
          } else {
            dependencies.onMapStopInteraction?.(endpoint.id)
          }
        },
      )
      syncTripRequest(state.tripRequest, state.venues ?? {}, data.index, state.buildings)
    } catch (error) {
      transitIndex = previousTransitIndex
      transitData = previousTransitData
      routeOverlapMap = previousRouteOverlapMap
      throw error
    }

    const resourceStatus = markTransitLoaded(state.resourceStatus, {
      stopCount: data.index.stops.length,
      routeCount: data.index.routes.length,
    })
    updateState({
      transitIndex: data.index,
      selectedRouteId: reconciledSelection.route?.id ?? null,
      selectedRouteColor: reconciledSelection.route?.color ?? null,
      rememberedMobileRouteId: state.rememberedMobileRouteId && data.index.routeById.has(state.rememberedMobileRouteId)
        ? state.rememberedMobileRouteId
        : null,
      resourceStatus,
    })
    if (mobileRoutesActive) activateMobileRoute()
    if (data.geometry === null) {
      if (reconciledSelection.route || liveVehiclesVisible) ensureTransitGeometry()
      else if (!geometryRequested) {
        geometryPreloadTimer = setTimeout(() => {
          geometryPreloadTimer = null
          ensureTransitGeometry(true)
        }, GEOMETRY_PRELOAD_DELAY_MS)
      }
    }
    requestJourneyPlanning()
  }

  const handleLoadFailure = (
    resource: 'venue' | 'transit',
    error: unknown,
  ): void => {
    if (resource === 'transit') {
      transitData = null
      resetJourney()
    } else if (resource === 'venue') {
      resetJourney()
    }
    const message = resource === 'venue'
      ? 'Unable to load venue data'
      : getTransitFailureMessage(error)
    const resourceStatus = resource === 'venue'
      ? markVenueFailed(state.resourceStatus, message)
      : markTransitFailed(state.resourceStatus, message)
    updateState({ resourceStatus })
    console.error(error)
  }

  const resourceLoading = createNavigationSessionResourceLoading({
    mapReady: dependencies.map.ready,
    isDisposed: () => disposed,
    loadVenues: dependencies.loadVenues,
    loadTransit: dependencies.loadTransit,
    enqueue: enqueueTransition,
    onVenueLoaded: handleVenueLoad,
    onTransitLoaded: handleTransitLoad,
    onLoadFailure: handleLoadFailure,
  })

  const panelTransitions = createNavigationSessionPanelTransitions({
    isDisposed: () => disposed,
    enqueue: enqueueTransition,
    getExploreState: () => state.exploreState,
    getVenues: () => state.venues,
    setExploreState: (exploreState) => updateState({ exploreState }),
    selectVenue: (venue) => dependencies.map.selectVenue(venue),
    getBuildings: () => state.buildings,
    selectBuilding: (building) => dependencies.map.selectBuilding(building),
    clearVenue: () => dependencies.map.clearVenue(),
  })
  let personalWaypointPlacementChange: ((coordinate: MapCoordinate) => void) | null = null

  const setActiveRoute = (routeId: string | null, remember: boolean, fit = true): void => {
    const route = routeId && transitIndex ? transitIndex.routeById.get(routeId) : undefined
    const nextRouteId = route?.id ?? null
    if (nextRouteId) ensureTransitGeometry()
    const selection = {
      route: route ?? null,
      overlappingRouteIds: nextRouteId
        ? routeOverlapMap.get(nextRouteId) ?? EMPTY_ROUTE_OVERLAP
        : EMPTY_ROUTE_OVERLAP,
    }
    if (fit) dependencies.map.setRouteSelection(selection)
    else dependencies.map.setRouteSelection(selection, false)
    updateState({
      selectedRouteId: nextRouteId,
      selectedRouteColor: route?.color ?? null,
      ...(remember && nextRouteId ? { rememberedMobileRouteId: nextRouteId } : {}),
    })
  }

  function activateMobileRoute(): void {
    if (geometryFailed) return
    const routeId = state.rememberedMobileRouteId && transitIndex?.routeById.has(state.rememberedMobileRouteId)
      ? state.rememberedMobileRouteId
      : transitIndex?.routes[0]?.id ?? null
    if (!routeId) return
    setActiveRoute(routeId, true)
  }


  return {
    getState() {
      return state
    },

    subscribe(listener) {
      if (!disposed) listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    start: (signal) => startup.start(signal, resourceLoading),

    enterMobileRoutes() {
      enqueueTransition(() => {
        if (disposed) return
        mobileRoutesActive = true
        panelTransitions.openBusRoutes()
        ensureTransitGeometry()
        activateMobileRoute()
      })
    },

    suspendMobileRoutes() {
      enqueueTransition(() => {
        if (disposed || !mobileRoutesActive) return
        mobileRoutesActive = false
        dependencies.map.dismissPopup()
        setActiveRoute(null, false, false)
      })
    },

    leaveMobileRoutes() {
      enqueueTransition(() => {
        if (disposed) return
        mobileRoutesActive = false
        setActiveRoute(null, false, false)
        panelTransitions.closeToRoot()
      })
    },

    deselectMobileRoute() {
      enqueueTransition(() => {
        if (disposed || !mobileRoutesActive) return
        dependencies.map.dismissPopup()
        setActiveRoute(null, false, false)
      })
    },

    selectMobileRoute(routeId) {
      enqueueTransition(() => {
        if (disposed || geometryFailed || !mobileRoutesActive || !transitIndex?.routeById.has(routeId)) return
        dependencies.map.dismissPopup()
        ensureTransitGeometry()
        if (state.selectedRouteId === routeId) {
          dependencies.map.refitRoute()
          return
        }
        setActiveRoute(routeId, true)
      })
    },

    focusStop(stopId) {
      enqueueTransition(() => {
        if (disposed || !transitIndex?.stopById.has(stopId)) return
        dependencies.map.focusStop(stopId)
      })
    },

    focusStopInStopsTab(stopId) {
      enqueueTransition(() => {
        if (disposed || !transitIndex?.stopById.has(stopId)) return
        dependencies.map.focusStopInStopsTab(stopId)
      })
    },

    clearStopsPin() {
      if (disposed) return
      dependencies.map.clearStopsPin()
    },

    focusCurrentLocationIfKnown() {
      enqueueTransition(() => {
        if (disposed) return
        const fix = dependencies.locationTracker.getState().latestFix
        if (!fix || !isValidLocationCoordinates(fix.longitude, fix.latitude)) return
        dependencies.map.focusCurrentLocation(fix)
      })
    },

    refitExploreTarget() {
      enqueueTransition(() => {
        if (disposed) return
        const explore = state.exploreState
        if (explore.mode === 'venue-detail') {
          dependencies.map.refitSelectedVenue()
          return
        }
        if (explore.mode === 'bus-routes' && state.selectedRouteId) dependencies.map.refitRoute()
      })
    },

    setStopsPinVisible(visible) {
      if (disposed) return
      dependencies.map.setStopsPinVisible(visible)
    },

    setNearbyStopHighlight(stopIds) {
      if (disposed) return
      dependencies.map.setNearbyStopHighlight(stopIds)
    },

    setPlanLayersVisible(visible) {
      if (disposed) return
      dependencies.map.setPlanLayersVisible(visible)
    },

    setLiveVehicles(vehicles, visible) {
      if (disposed) return
      liveVehiclesVisible = visible
      dependencies.map.setLiveVehicles(vehicles, visible)
      // Live buses snap and show their next stop from route geometry, so buses on screen need it
      // even when no route or Bus routes list has asked for geometry yet.
      if (visible) ensureTransitGeometry()
    },

    enableLocationTracking() {
      if (disposed) return
      if (!state.locationMarkerVisible) {
        dependencies.map.setCurrentLocation(state.location.latestFix, true)
        updateState({ locationMarkerVisible: true })
      }
      // Keep this call synchronous so browsers can associate permission with the user's action.
      dependencies.locationTracker.enable()
    },

    locateUser() {
      if (disposed) return
      const currentLocation = state.location
      const hasLocationError = currentLocation.status === 'denied' ||
        currentLocation.status === 'unavailable' ||
        currentLocation.status === 'timeout' ||
        currentLocation.status === 'invalid'
      const shouldRestartTracking = hasLocationError || currentLocation.status === 'stale'

      if (shouldRestartTracking) {
        dependencies.locationTracker.disable()
      }

      if (!state.locationMarkerVisible) {
        dependencies.map.setCurrentLocation(currentLocation.latestFix, true)
        updateState({ locationMarkerVisible: true })
      }

      const hasActiveLocationFix = currentLocation.status === 'tracking' &&
        currentLocation.latestFix !== null &&
        isValidLocationCoordinates(
          currentLocation.latestFix.longitude,
          currentLocation.latestFix.latitude,
        )

      if (hasActiveLocationFix) {
        locationFocusRequested = false
        dependencies.map.focusCurrentLocation(currentLocation.latestFix!)
      } else {
        dependencies.map.resetView(getLocationControlTarget(currentLocation))
        locationFocusRequested = true
      }

      // Keep this call synchronous so browsers can associate permission with the user's action.
      dependencies.locationTracker.enable()
    },

    useCurrentLocationForOrigin() {
      if (
        disposed ||
        state.originLocationRequest.status === 'requesting'
      ) return

      const requestId = ++originLocationRequestId
      const currentLocation = state.location
      const hasActiveLocationFix = currentLocation.status === 'tracking' &&
        currentLocation.latestFix !== null &&
        isValidLocationCoordinates(
          currentLocation.latestFix.longitude,
          currentLocation.latestFix.latitude,
        )

      if (hasActiveLocationFix) {
        enqueueTransition(() => applyCurrentLocationOrigin(requestId, currentLocation.latestFix))
        return
      }

      // Wait for the first valid tracking fix from the watch, so the live marker starts too.
      pendingOriginCaptureId = requestId
      updateState({
        originLocationRequest: { status: 'requesting', error: null },
      })
      if (!state.locationMarkerVisible) {
        dependencies.map.setCurrentLocation(state.location.latestFix, true)
        updateState({ locationMarkerVisible: true })
      }
      // Keep this call synchronous so browsers can associate permission with the user's action.
      // Setting the pending id first lets a synchronous failure from enable() be reported.
      dependencies.locationTracker.enable()
    },

    cancelOriginLocationRequest() {
      if (disposed) return
      cancelOriginLocationRequest()
    },

    disableLocationTracking() {
      if (disposed) return
      // Turning tracking off would leave a pending origin capture waiting forever.
      cancelOriginLocationRequest()
      dependencies.locationTracker.disable()
    },
    hideLocationMarker() {
      if (disposed) return
      dependencies.map.setCurrentLocation(state.location.latestFix, false)
      updateState({ locationMarkerVisible: false })
    },

    showLocationMarker() {
      if (disposed) return
      dependencies.map.setCurrentLocation(state.location.latestFix, true)
      updateState({ locationMarkerVisible: true })
    },

    setTripEndpoint(role, endpoint) {
      setTripEndpointCommand(role, endpoint)
    },

    setPersonalWaypointCollection(waypoints) {
      enqueueTransition(() => {
        if (disposed) return
        if (waypoints === null) {
          // A failed local read is not an empty collection; keep any selected waypoint endpoint.
          personalWaypointsById = null
          return
        }
        personalWaypointsById = new Map(waypoints.map((waypoint) => [waypoint.id, waypoint]))
        const request = reconcilePersonalWaypointEndpoints(state.tripRequest, waypoints)
        if (request !== state.tripRequest) updateTripRequest(request)
      })
    },

    navigateTo(destination) {
      const canonicalDestination = canonicalizeTripEndpoint(
        destination,
        state.venues,
        transitIndex,
        state.buildings,
        personalWaypointsById,
      )
      if (disposed || canonicalDestination === null) return
      enqueueTransition(() => {
        if (disposed) return
        const location = state.location
        const currentLocationOrigin = location.status === 'tracking' && location.latestFix !== null
          ? createCurrentLocationTripEndpoint(location.latestFix)
          : null
        updateTripRequest({
          origin: currentLocationOrigin ?? state.tripRequest.origin,
          destination: canonicalDestination,
        })
      })
    },

    clearTripEndpoint(role) {
      enqueueTransition(() => {
        if (disposed || !isTripEndpointRole(role)) return
        updateTripRequest(clearTripEndpoint(state.tripRequest, role))
      })
    },

    swapTripEndpoints() {
      enqueueTransition(() => {
        if (disposed) return
        updateTripRequest(swapTripEndpoints(state.tripRequest))
      })
    },

    clearTrip() {
      enqueueTransition(() => {
        if (disposed) return
        updateTripRequest(createEmptyTripRequest())
      })
    },

    searchPaths() {
      cancelOriginLocationRequest()
      if (
        disposed ||
        journeyPlanningAbortController ||
        state.path.status === 'loading' ||
        !state.tripRequest.origin ||
        !state.tripRequest.destination
      ) return
      journeyPlanningRequested = true
      enqueueTransition(() => {
        if (disposed) return
        const originRefreshed = refreshCurrentLocationOrigin()
        // Replacing the origin resets the planning request, so mark it again.
        journeyPlanningRequested = true
        updateState({
          path: createJourneyStateWithStatus('loading'),
          ...(originRefreshed ? {} : {
            originLocationRequest: {
              status: 'error',
              error: 'Could not update your location. Using your earlier position.',
            },
          }),
        })
        requestJourneyPlanning()
      })
    },

    replanPath() {
      if (disposed || !journeyPlanningRequested) return
      cancelJourneyPlanning()
      enqueueTransition(() => {
        if (!disposed) requestJourneyPlanning()
      })
    },

    selectJourneyOption(candidateKey) {
      if (disposed || state.path.status !== 'ready') return
      const candidate = state.path.displayedCandidates.find(({ candidateKey: key }) => (
        key === candidateKey
      ))
      if (!candidate || state.path.selectedCandidateKey === candidateKey) return
      const options: readonly MapJourneyOption[] = state.path.displayedCandidates.map((item) => ({
        candidateKey: item.candidateKey,
        path: item.path,
      }))
      dependencies.map.setJourneyOptions(options, candidate.candidateKey)
      updateState({
        path: {
          ...state.path,
          path: candidate.path,
          selectedCandidateKey: candidate.candidateKey,
        },
      })
    },

    setExploreQuery: panelTransitions.setExploreQuery,
    setExploreKind: panelTransitions.setExploreKind,
    selectVenue: panelTransitions.selectVenue,
    selectBuilding: panelTransitions.selectBuilding,
    selectBuildingPart: panelTransitions.selectBuildingPart,
    clearVenueSelection: panelTransitions.clearVenueSelection,
    back: panelTransitions.back,
    escape: panelTransitions.escape,
    closeToRoot: panelTransitions.closeToRoot,
    handleMapClick(coordinate: MapCoordinate) {
      if (disposed) return
      if (personalWaypointPlacementChange) {
        if (isValidLocationCoordinates(coordinate[0], coordinate[1])) {
          personalWaypointPlacementChange(coordinate)
        }
        return
      }
      panelTransitions.handleMapClick()
    },

    setViewportInsets(insets: MapViewportInsets) {
      if (disposed) return
      viewportInsets = { ...insets }
      dependencies.map.setViewportInsets(viewportInsets)
    },

    setPresentationBottomInset(bottom: number | null) {
      if (disposed) return
      dependencies.map.setPresentationBottomInset(bottom)
    },

    setVisibleCenterZoom(enabled: boolean) {
      if (disposed) return
      dependencies.map.setVisibleCenterZoom(enabled)
    },

    setWaypointPlacement(coordinate, editable, onChange) {
      if (disposed) return
      personalWaypointPlacementChange = coordinate && editable ? onChange : null
      dependencies.map.setWaypointPlacement(coordinate, editable, onChange)
    },

    setPersonalWaypoints(waypoints, visible, onSelect) {
      if (disposed) return
      dependencies.map.setPersonalWaypoints(waypoints, visible, onSelect)
    },

    setCommunityWaypoints(waypoints, onSelect) {
      if (disposed) return
      dependencies.map.setCommunityWaypoints(waypoints, onSelect)
    },

    focusPersonalWaypoint(waypoint) {
      if (disposed) return
      dependencies.map.focusPersonalWaypoint(waypoint)
    },

    focusCommunityWaypoint(waypoint) {
      if (disposed) return
      dependencies.map.focusCommunityWaypoint(waypoint)
    },

    panToCoordinate(coordinate) {
      if (disposed) return
      dependencies.map.panToCoordinate(coordinate)
    },

    dismissStopPopup() {
      if (disposed) return false
      return dependencies.map.dismissStopPopup()
    },

    dismissMapPopup() {
      if (disposed) return false
      return dependencies.map.dismissPopup()
    },

    zoomIn() {
      if (disposed) return
      dependencies.map.zoomIn()
    },

    zoomOut() {
      if (disposed) return
      dependencies.map.zoomOut()
    },

    resetNorth() {
      if (disposed) return
      dependencies.map.resetNorth()
    },

    fitJourneyRoutes() {
      if (disposed) return
      dependencies.map.fitJourneyRoutes()
    },

    fitSelectedJourney() {
      if (disposed) return
      dependencies.map.fitSelectedJourney()
    },

    resetView() {
      enqueueTransition(() => {
        if (disposed) return
        dependencies.map.resetView(getResetTarget({
          panelMode: state.exploreState.mode,
          selectedVenue: state.exploreState.selectedVenue,
          selectedRouteId: state.selectedRouteId,
          tripRequest: state.tripRequest,
          venues: state.venues,
          buildings: state.buildings,
          transitIndex,
        }))
      })
    },

    reportMapError(error) {
      enqueueTransition(() => {
        if (disposed) return
        updateState({ mapError: 'Unable to load map tiles' })
        console.error('Map error:', error)
      })
    },

    reportStartupFailure() {
      enqueueTransition(() => {
        if (disposed || startupFailureReported) return
        startupFailureReported = true
        publishStartupFailure()
      })
    },

    dispose() {
      if (disposed) return
      disposed = true
      transitionQueue.clear()
      startup.dispose()
      cancelGeometryPreload()
      geometryLoadController?.abort()
      geometryLoadController = null
      geometryLoadPromise = null
      cancelJourneyPlanning()
      invalidateOriginLocationRequest()
      unsubscribeLocation()
      dependencies.locationTracker.dispose()
      listeners.clear()
      dependencies.map.dispose()
    },
  }
}
