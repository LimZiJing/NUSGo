import { useCallback, useMemo, useRef, useEffect } from 'react'
import type { DeviceLocationFix, LocationTrackingState } from '../../../domain/location/types'
import type { TransitIndex } from '../../../domain/transit'
import {
  getPublicBusArrivalPollSchedule,
  isOlderPublicBusArrivalSnapshot,
  type PublicBusArrivalSnapshot,
} from '../../../domain/transit/public-bus-arrivals'
import {
  getShuttleArrivalPollSchedule,
  type ShuttleArrivalSnapshot,
} from '../../../domain/transit/arrivals'
import { getStopDetailsModel, type StopDetailsModel } from '../data/stop-details-model'
import { getStopsForList, getStopsWithinNearbyRadius, type StopListEntry } from '../data/stop-list-data'
import { LIVE_TIMES_UNAVAILABLE_MESSAGE, type StopPollState, type StopTimingDataOptions } from '../data/stop-timing-data'
import { useStopsArrivals, type StopsArrivalLoader, type StopsArrivalsState } from './use-stops-arrivals'
import { useStopsServiceWindows, type StopsServiceWindowsLoader } from './use-stops-service-windows'
import { useStopsState } from '../state/use-stops-state'
import type { StopsState } from '../state/stops-state'
import type { MinuteFormat } from '../../../domain/trip/minute-format'
import { DEFAULT_MINUTE_FORMAT } from '../../../domain/trip/minute-format'

type Coordinate = { readonly longitude: number; readonly latitude: number }

export interface StopsWorkflowOptions {
  readonly minuteFormat?: MinuteFormat
  readonly transitIndex: TransitIndex | null
  readonly mapCenter: Coordinate | null
  readonly location: LocationTrackingState
  readonly active: boolean
  readonly loadArrivals: StopsArrivalLoader<ShuttleArrivalSnapshot>
  readonly loadPublicArrivals: StopsArrivalLoader<PublicBusArrivalSnapshot>
  readonly loadServiceWindows: StopsServiceWindowsLoader
  readonly requestLocation: (() => void) | null
  readonly locateFromControl: () => void
  readonly enableLocationTracking: () => void
}

export interface StopsWorkflow {
  readonly state: StopsState
  readonly favoriteStops: readonly { readonly id: string; readonly name: string }[]
  readonly selectedStop: StopDetailsModel | null
  readonly stopListEntries: readonly StopListEntry[]
  readonly stopListLoading: boolean
  /** Stop IDs within the Nearby radius of the settled map centre; empty outside Stops -> Nearby. */
  readonly nearbyHighlightStopIds: readonly string[]
  /** True only while Stops is the active view and Nearby is the selected list. */
  readonly showNearbyCrosshair: boolean
  readonly selectedStopFavorite: boolean
  readonly locationNotice: string | null
  readonly noLiveData: boolean
  readonly liveArrivalMessage: string | null
  readonly focusStop: (stopId: string) => void
  readonly selectStopList: (list: 'nearby' | 'favourites') => void
  readonly toggleFavorite: (stopId: string) => void
  readonly removeFavorite: (stopId: string) => void
  readonly clearFavoriteStops: () => void
  readonly reorderFavorite: (stopId: string, targetIndex: number) => boolean
  readonly toggleExpanded: (stopId: string) => void
  readonly dismissLocationNotice: () => void
  readonly backToStops: () => void
  readonly locateFromControl: () => void
}

// One failed poll is usually a blip, so the pill only turns red after two in a row.
const FAILING_POLL_THRESHOLD = 2

function getPollState({ status, failedPolls }: StopsArrivalsState<unknown>): StopPollState {
  if (failedPolls >= FAILING_POLL_THRESHOLD) return 'failing'
  return status === 'refreshing' ? 'refreshing' : 'idle'
}

function hasLocationError(location: LocationTrackingState): boolean {
  return ['denied', 'unavailable', 'timeout', 'invalid'].includes(location.status)
}

export function useStopsWorkflow({
  minuteFormat = DEFAULT_MINUTE_FORMAT,
  transitIndex,
  mapCenter,
  location,
  active,
  loadArrivals,
  loadPublicArrivals,
  loadServiceWindows,
  requestLocation,
  locateFromControl,
  enableLocationTracking,
}: StopsWorkflowOptions): StopsWorkflow {
  const [state, dispatch] = useStopsState(transitIndex)
  const initialNearbyLocationRequestedRef = useRef(false)
  const lastMapCenterRef = useRef<Coordinate | null>(null)
  const pendingNearbyExpansionRef = useRef(false)
  const locationError = hasLocationError(location)
  const locationFix: DeviceLocationFix | null = locationError ? null : location.latestFix

  const focusedStop = state.focusedStopId === null
    ? undefined
    : transitIndex?.stopById.get(state.focusedStopId)
  const nearbyEntries = useMemo(() => transitIndex ? getStopsForList(
    transitIndex,
    'nearby',
    mapCenter,
    locationFix,
    state.favoriteStopIds,
  ) : [], [locationFix, mapCenter, state.favoriteStopIds, transitIndex])
  const stopListData = useMemo(() => state.list === 'nearby'
    ? nearbyEntries
    : transitIndex ? getStopsForList(
      transitIndex,
      'favourites',
      mapCenter,
      locationFix,
      state.favoriteStopIds,
    ) : [], [locationFix, mapCenter, nearbyEntries, state.favoriteStopIds, state.list, transitIndex])

  const arrivalRequests = useMemo(() => {
    const requests = new Map<string, { readonly stopId: string; readonly stopName: string }>()
    for (const { stop } of stopListData) {
      requests.set(stop.id, { stopId: stop.id, stopName: stop.longName })
    }
    if (focusedStop) {
      requests.set(focusedStop.id, { stopId: focusedStop.id, stopName: focusedStop.longName })
    }
    return [...requests.values()]
  }, [focusedStop, stopListData])
  const stopArrivals = useStopsArrivals(
    loadArrivals,
    active,
    arrivalRequests,
    undefined,
    getShuttleArrivalPollSchedule,
  )
  const publicArrivalRequests = useMemo(() => arrivalRequests.filter(({ stopId }) => (
    transitIndex?.stopById.get(stopId)?.services.some((service) => service.startsWith('PUB:')) ?? false
  )), [arrivalRequests, transitIndex])
  const publicStopArrivals = useStopsArrivals(
    loadPublicArrivals,
    active,
    publicArrivalRequests,
    isOlderPublicBusArrivalSnapshot,
    getPublicBusArrivalPollSchedule,
  )
  const serviceRouteIds = useMemo(() => {
    const routeIds = new Set<string>()
    for (const { stopId } of arrivalRequests) {
      for (const routeId of transitIndex?.routeIdsByStopId.get(stopId) ?? []) routeIds.add(routeId)
    }
    return [...routeIds].sort()
  }, [arrivalRequests, transitIndex])
  const stopServiceWindows = useStopsServiceWindows(loadServiceWindows, active, serviceRouteIds)
  const stopArrivalsUpdating = stopArrivals.status === 'refreshing' || stopArrivals.status === 'error'

  const timingOptions: StopTimingDataOptions = {
    minuteFormat,
    favoriteStopIds: state.favoriteStopIds,
    arrivalSnapshot: stopArrivals.snapshot,
    arrivalSnapshotReceivedAtMs: stopArrivals.snapshotReceivedAtMs,
    publicArrivalSnapshotReceivedAtMs: publicStopArrivals.snapshotReceivedAtMs,
    nowMs: stopArrivals.nowMs,
    serviceWindows: stopServiceWindows.windows,
    isRefreshing: stopArrivalsUpdating,
    publicArrivalSnapshot: publicStopArrivals.snapshot,
    pollState: getPollState(stopArrivals),
    publicPollState: getPollState(publicStopArrivals),
  }
  const selectedStop = focusedStop && transitIndex
    ? getStopDetailsModel(focusedStop, transitIndex, timingOptions)
    : null
  // Uses the same settled centre and radius as the Nearby expansion, but ignores card expansion state.
  const nearbyHighlightStopIds = useMemo(() => active && state.list === 'nearby'
    ? getStopsWithinNearbyRadius(transitIndex, mapCenter).map(({ stop }) => stop.id)
    : [], [active, mapCenter, state.list, transitIndex])
  const stopListEntries: readonly StopListEntry[] = transitIndex
    ? stopListData.map(({ stop, distanceMeters }) => ({
      stop: getStopDetailsModel(stop, transitIndex, timingOptions),
      distanceMeters,
      favorite: state.favoriteStopIds.includes(stop.id),
      expanded: state.expandedStopIds[state.list].includes(stop.id),
    }))
    : []
  const favoriteStops = useMemo(() => state.favoriteStopIds.flatMap((stopId) => {
    const stop = transitIndex?.stopById.get(stopId)
    return stop ? [{ id: stop.id, name: stop.longName }] : []
  }), [state.favoriteStopIds, transitIndex])

  useEffect(() => {
    if (mapCenter) {
      const previousCenter = lastMapCenterRef.current
      if (
        previousCenter === null ||
        previousCenter.longitude !== mapCenter.longitude ||
        previousCenter.latitude !== mapCenter.latitude
      ) {
        pendingNearbyExpansionRef.current = true
        lastMapCenterRef.current = mapCenter
      }
    }

    if (
      !pendingNearbyExpansionRef.current || !transitIndex || !active ||
      state.list !== 'nearby' || !mapCenter
    ) return

    dispatch({
      type: 'set-nearby-expanded',
      stopIds: getStopsWithinNearbyRadius(transitIndex, mapCenter)
        .map(({ stop }) => stop.id),
    })
    pendingNearbyExpansionRef.current = false
  }, [active, dispatch, mapCenter, state.list, transitIndex])

  useEffect(() => {
    if (
      !requestLocation || !active || state.list !== 'nearby' ||
      location.status !== 'disabled' || initialNearbyLocationRequestedRef.current
    ) return
    initialNearbyLocationRequestedRef.current = true
    requestLocation?.()
  }, [active, location.status, requestLocation, state.list])

  const focusStop = useCallback((stopId: string): void => {
    dispatch({ type: 'focus-stop', stopId })
  }, [dispatch])
  const selectStopList = useCallback((list: 'nearby' | 'favourites'): void => {
    if (list === 'nearby' && location.status === 'disabled') enableLocationTracking()
    dispatch({ type: 'select-list', list })
  }, [dispatch, enableLocationTracking, location.status])
  const toggleFavorite = useCallback((stopId: string): void => {
    dispatch({ type: 'toggle-favorite', stopId })
  }, [dispatch])
  const removeFavorite = useCallback((stopId: string): void => {
    dispatch({ type: 'remove-favorite', stopId })
  }, [dispatch])
  const clearFavoriteStops = useCallback((): void => {
    dispatch({ type: 'clear-favorites' })
  }, [dispatch])
  const reorderFavorite = useCallback((stopId: string, targetIndex: number): boolean => {
    if (targetIndex < 0 || targetIndex >= state.favoriteStopIds.length) return false
    dispatch({ type: 'reorder-favourites', stopId, targetIndex })
    return true
  }, [dispatch, state.favoriteStopIds.length])
  const toggleExpanded = useCallback((stopId: string): void => {
    dispatch({ type: 'toggle-expanded', stopId })
  }, [dispatch])
  const dismissLocationNotice = useCallback((): void => {
    dispatch({ type: 'dismiss-location-notice' })
  }, [dispatch])
  const backToStops = useCallback((): void => {
    dispatch({ type: 'back-to-stops' })
  }, [dispatch])

  const locationNotice = locationError && !state.locationNoticeDismissed
    ? 'Location is unavailable. Showing stops near the map centre without distances.'
    : null
  const noLiveData = !stopArrivals.snapshot && !publicStopArrivals.snapshot && stopArrivals.status === 'error'
  const liveArrivalMessage = stopArrivals.snapshot || publicStopArrivals.snapshot
    ? null
    : stopArrivals.status === 'loading'
      ? 'Updating…'
      : noLiveData
        ? LIVE_TIMES_UNAVAILABLE_MESSAGE
        : null

  return {
    state,
    favoriteStops,
    selectedStop,
    stopListEntries,
    stopListLoading: !transitIndex || (state.list === 'nearby' && !mapCenter),
    nearbyHighlightStopIds,
    showNearbyCrosshair: active && state.list === 'nearby',
    selectedStopFavorite: focusedStop ? state.favoriteStopIds.includes(focusedStop.id) : false,
    locationNotice,
    noLiveData,
    liveArrivalMessage,
    focusStop,
    selectStopList,
    toggleFavorite,
    removeFavorite,
    clearFavoriteStops,
    reorderFavorite,
    toggleExpanded,
    dismissLocationNotice,
    backToStops,
    locateFromControl,
  }
}
