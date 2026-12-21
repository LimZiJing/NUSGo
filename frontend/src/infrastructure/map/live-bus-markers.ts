import { Marker, Popup, type Map } from 'maplibre-gl'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  SHUTTLE_VEHICLE_REFRESH_INTERVAL_MS,
  type ShuttleVehiclePosition,
} from '@nusgo/shared'
import type { TransitGeoJsonPosition, TransitStop } from '@nusgo/shared/transit/types'
import type { LoadedTransitData } from '../../app/contracts/data'
import type { LiveBusRouteMatchingOptions } from '../../app/contracts/map'
import type { RoutePositionBaseline } from './live-bus-routing'
import {
  isClosedRoute,
  interpolateRoutePosition,
  matchVehicleRoutePosition,
  snapToRoute,
} from './live-bus-routing'
import { createPopupCoordinator, type PopupContent } from './popup'
import { getRouteContrastTextColor } from '../../domain/transit/route-color'
import { BusIcon, CloseIcon } from '../../ui/icons'
import { IconButton } from '../../ui/button'
import { LiveBusVehicle } from './live-bus-vehicle'

const STALE_REMAINING_MS = SHUTTLE_VEHICLE_REFRESH_INTERVAL_MS

interface LiveBusMarkerRecord {
  readonly marker: Marker
  readonly element: HTMLButtonElement
  readonly popup: Popup
  popupContent: PopupContent
  readonly unregisterPopup: () => void
  disposePopupListeners: () => void
  popupOpen: boolean
  popupDirty: boolean
  vehicle: ShuttleVehiclePosition
  routeCoordinates: readonly TransitGeoJsonPosition[] | null
  progressMeters: number | null
  acceptedBaseline: RoutePositionBaseline | null
  acceptedExpiresAtMs: number | null
  positionUncertain: boolean
  animation: {
    readonly fromProgressMeters: number
    readonly toProgressMeters: number
    readonly progressDeltaMeters: number
    readonly startedAt: number
    readonly durationMs: number
  } | null
  staleTimer: ReturnType<typeof setTimeout> | null
  expiryTimer: ReturnType<typeof setTimeout> | null
}

type LiveBusPositionStatus = 'current' | 'stale' | 'uncertain'

export interface LiveBusMarkers {
  setTransitData(data: Pick<LoadedTransitData, 'index' | 'geometry'>): void
  setVehicles(vehicles: readonly ShuttleVehiclePosition[], visible: boolean): void
  dispose(): void
}

function vehicleKey(vehicle: ShuttleVehiclePosition): string {
  return `${vehicle.routeId}:${vehicle.plate}`
}

interface RouteStopProgress {
  readonly stop: TransitStop
  readonly progressMeters: number
}

/** First stop whose route progress is past `progressMeters + 5 m`, wrapping on closed loops. */
function findNextStop(
  stops: readonly RouteStopProgress[] | undefined,
  closedRoute: boolean,
  progressMeters: number | null,
): TransitStop | null {
  if (progressMeters === null || !stops || stops.length === 0) return null
  const threshold = progressMeters + 5
  let low = 0
  let high = stops.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (stops[middle].progressMeters > threshold) high = middle
    else low = middle + 1
  }
  if (low < stops.length) return stops[low].stop
  return closedRoute ? stops[0].stop : null
}

// Render the shared controls into MapLibre-owned DOM; native listeners are disposed below.
function createPopupButton(control: ReactElement): HTMLButtonElement {
  const template = document.createElement('template')
  template.innerHTML = renderToStaticMarkup(control)
  const button = template.content.firstElementChild
  if (!(button instanceof HTMLButtonElement)) throw new Error('Expected a popup button')
  return button
}

function createLiveBusPopupContent(
  routeName: string,
  vehicle: ShuttleVehiclePosition,
  nextStop: TransitStop | null,
  routeColor: string | undefined,
  onClose: () => void,
  onSelectStop?: (stopId: string) => void,
): PopupContent {
  const element = document.createElement('div')
  element.className = 'map-popup-content live-bus-popup-content'
  updateMarkerRouteColor(element, routeColor)
  const header = document.createElement('div')
  header.className = 'live-bus-popup-header'
  const routeBadge = document.createElement('strong')
  routeBadge.className = 'live-bus-popup-route'
  routeBadge.textContent = vehicle.routeId
  routeBadge.title = routeName
  const crowding = document.createElement('span')
  crowding.className = 'live-bus-popup-crowding'
  crowding.dataset.loadLevel = vehicle.load
  crowding.setAttribute('role', 'img')
  crowding.setAttribute('aria-label', vehicle.load === 'unknown'
    ? 'Crowding estimate unavailable'
    : `Estimated crowding: ${vehicle.load}`)
  crowding.title = 'Estimated crowding'
  const filledIcons = vehicle.load === 'low' ? 1 : vehicle.load === 'medium' ? 2 : vehicle.load === 'high' ? 3 : 0
  const busIconMarkup = renderToStaticMarkup(createElement(BusIcon, { size: 14 }))
  for (let index = 0; index < 3; index += 1) {
    const icon = document.createElement('span')
    icon.className = 'live-bus-popup-crowding-icon'
    icon.dataset.filled = index < filledIcons ? 'true' : 'false'
    icon.setAttribute('aria-hidden', 'true')
    icon.innerHTML = busIconMarkup
    crowding.append(icon)
  }
  const closeButton = createPopupButton(createElement(IconButton, {
    label: 'Close bus details', icon: createElement(CloseIcon), variant: 'plain',
    className: 'live-bus-popup-close', onClick: onClose,
  }))
  closeButton.addEventListener('click', onClose)
  header.append(routeBadge, crowding, closeButton)
  element.append(header)

  const nextStopDetail = document.createElement('div')
  nextStopDetail.className = 'live-bus-popup-next-stop'
  const nextStopLabel = document.createElement('span')
  nextStopLabel.className = 'live-bus-popup-label'
  nextStopLabel.textContent = 'Next stop'
  const button = nextStop && onSelectStop ? document.createElement('button') : null
  const nextStopName = document.createElement('strong')
  nextStopName.className = 'live-bus-popup-next-name'
  nextStopName.textContent = nextStop?.longName ?? 'Unavailable'
  nextStopDetail.append(nextStopLabel)
  element.append(nextStopDetail)

  const handleSelectStop = nextStop && onSelectStop
    ? () => onSelectStop(nextStop.id)
    : null
  if (button && nextStop) {
    button.type = 'button'
    button.className = 'live-bus-popup-stop-action'
    button.dataset.hoverFilter = 'none'
    button.setAttribute('aria-label', `View details for ${nextStop.longName} bus stop`)
    const chevron = document.createElement('span')
    chevron.className = 'live-bus-popup-chevron'
    chevron.setAttribute('aria-hidden', 'true')
    chevron.textContent = '›'
    button.append(nextStopName, chevron)
    if (handleSelectStop) button.addEventListener('click', handleSelectStop)
    nextStopDetail.append(button)
  } else {
    nextStopDetail.append(nextStopName)
  }

  return {
    element,
    dispose() {
      closeButton.removeEventListener('click', onClose)
      if (button && handleSelectStop) button.removeEventListener('click', handleSelectStop)
    },
  }
}

function createMarkerElement(
  vehicle: ShuttleVehiclePosition,
  routeName: string,
  nextStop: TransitStop | null,
  routeColor: string | undefined,
  mapBearing: number,
): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = 'live-bus-marker'
  element.dataset.routeId = vehicle.routeId
  element.dataset.loadLevel = vehicle.load

  const heading = document.createElement('span')
  heading.className = 'live-bus-marker-heading'
  heading.setAttribute('aria-hidden', 'true')
  element.append(heading)
  const body = document.createElement('span')
  body.className = 'live-bus-marker-body'
  body.setAttribute('aria-hidden', 'true')
  body.innerHTML = renderToStaticMarkup(createElement(LiveBusVehicle))
  heading.append(body)
  const badge = document.createElement('span')
  badge.className = 'live-bus-marker-route'
  badge.setAttribute('aria-hidden', 'true')
  badge.textContent = vehicle.routeId
  element.append(badge)
  updateMarkerRouteColor(element, routeColor)
  updateMarkerHeading(element, vehicle.headingDegrees, mapBearing)
  updateMarkerLabel(element, routeName, vehicle, nextStop)
  return element
}

function updateMarkerRouteColor(element: HTMLElement, routeColor: string | undefined): void {
  if (routeColor) {
    element.style.setProperty('--live-bus-route-color', routeColor)
    element.style.setProperty('--live-bus-route-text', getRouteContrastTextColor(routeColor))
  } else {
    element.style.removeProperty('--live-bus-route-color')
    element.style.removeProperty('--live-bus-route-text')
  }
}

function updateMarkerHeading(element: HTMLElement, headingDegrees: number, mapBearing: number): void {
  const heading = element.querySelector<HTMLElement>('.live-bus-marker-heading')
  if (!heading) return
  if (!Number.isFinite(headingDegrees)) {
    heading.style.visibility = 'hidden'
    return
  }
  heading.style.visibility = ''
  heading.style.transform = `rotateX(45deg) rotateZ(${headingDegrees - mapBearing}deg)`
}

function updateMarkerLabel(
  element: HTMLButtonElement,
  routeName: string,
  vehicle: ShuttleVehiclePosition,
  nextStop: TransitStop | null,
  positionStatus: LiveBusPositionStatus = 'current',
): void {
  const crowding = vehicle.load === 'unknown'
    ? 'Crowding estimate unavailable.'
    : `Estimated crowding: ${vehicle.load}.`
  const nextStopLabel = nextStop ? ` Next stop: ${nextStop.longName}.` : ''
  const positionLabel = positionStatus === 'uncertain'
    ? ' Position uncertain; held at the last accepted location.'
    : positionStatus === 'stale'
      ? ' Position is stale.'
      : ''
  element.setAttribute('aria-label', `${routeName} bus.${nextStopLabel} ${crowding}${positionLabel}`)
}

function clearTimer(timer: ReturnType<typeof setTimeout> | null): void {
  if (timer !== null) clearTimeout(timer)
}

function toMutableCoordinate(coordinate: readonly [number, number]): [number, number] {
  return [coordinate[0], coordinate[1]]
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function stopAnimation(record: LiveBusMarkerRecord): void {
  record.animation = null
}

export function createLiveBusMarkers(
  map: Map,
  onSelectStop?: (stopId: string) => void,
  routeMatchingOptions?: LiveBusRouteMatchingOptions,
): LiveBusMarkers {
  const records = new globalThis.Map<string, LiveBusMarkerRecord>()
  const routeCoordinatesById = new globalThis.Map<string, readonly TransitGeoJsonPosition[]>()
  const popupCoordinator = createPopupCoordinator()
  let transitData: Pick<LoadedTransitData, 'index' | 'geometry'> | null = null
  let disposed = false
  let activeVehicles: readonly ShuttleVehiclePosition[] = []
  let visible = false
  let routeStopsById = new globalThis.Map<string, readonly RouteStopProgress[]>()
  const closedRouteIds = new globalThis.Set<string>()
  let animationFrame: number | null = null

  // Stop progress is snapped once per route and geometry, so each vehicle update only searches.
  const precomputeRouteStops = (): void => {
    routeStopsById = new globalThis.Map()
    closedRouteIds.clear()
    if (!transitData) return
    for (const route of transitData.index.routes) {
      const routeCoordinates = routeCoordinatesById.get(route.id)
      if (!routeCoordinates) continue
      const stops: RouteStopProgress[] = []
      for (const stopId of route.stopIds) {
        const stop = transitData.index.stopById.get(stopId)
        if (!stop) continue
        const position = snapToRoute([stop.longitude, stop.latitude], routeCoordinates)
        if (position) stops.push({ stop, progressMeters: position.progressMeters })
      }
      stops.sort((first, second) => first.progressMeters - second.progressMeters)
      routeStopsById.set(route.id, stops)
      if (isClosedRoute(routeCoordinates)) closedRouteIds.add(route.id)
    }
  }

  const getNextStop = (routeId: string, progressMeters: number | null): TransitStop | null => (
    findNextStop(routeStopsById.get(routeId), closedRouteIds.has(routeId), progressMeters)
  )

  const hasRunningAnimation = (): boolean => {
    for (const record of records.values()) {
      if (record.animation !== null) return true
    }
    return false
  }

  const cancelAnimationTick = (): void => {
    if (animationFrame !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(animationFrame)
    }
    animationFrame = null
  }

  const cancelAnimationTickIfIdle = (): void => {
    if (!hasRunningAnimation()) cancelAnimationTick()
  }

  const advanceRecordAnimation = (record: LiveBusMarkerRecord): void => {
    const animation = record.animation
    const routeCoordinates = record.routeCoordinates
    if (!animation || !routeCoordinates) return
    const progress = Math.min(1, Math.max(0, (Date.now() - animation.startedAt) / animation.durationMs))
    const routePosition = interpolateRoutePosition(
      routeCoordinates,
      animation.fromProgressMeters,
      animation.toProgressMeters,
      progress,
      animation.progressDeltaMeters,
    )
    if (routePosition) {
      record.progressMeters = routePosition.progressMeters
      record.marker.setLngLat(toMutableCoordinate(routePosition.coordinate))
    }
    if (progress >= 1) record.animation = null
  }

  // One shared tick advances every moving vehicle; it stops once no marker is animating.
  const runAnimationTick = (): void => {
    animationFrame = null
    if (disposed || !visible) return
    let animating = false
    for (const record of records.values()) {
      if (!record.animation) continue
      advanceRecordAnimation(record)
      if (record.animation) animating = true
    }
    if (animating) scheduleAnimationTick()
  }

  const scheduleAnimationTick = (): void => {
    if (animationFrame !== null || typeof requestAnimationFrame !== 'function') return
    animationFrame = requestAnimationFrame(runAnimationTick)
  }


  // Rotate only the arrow; the bus and route badge stay readable in screen space.
  const updateHeadings = (): void => {
    const mapBearing = map.getBearing()
    for (const record of records.values()) {
      updateMarkerHeading(record.element, record.vehicle.headingDegrees, mapBearing)
    }
  }
  map.on('rotate', updateHeadings)

  const removeRecord = (key: string): void => {
    const record = records.get(key)
    if (!record) return
    clearTimer(record.staleTimer)
    clearTimer(record.expiryTimer)
    stopAnimation(record)
    cancelAnimationTickIfIdle()
    record.disposePopupListeners()
    record.unregisterPopup()
    record.popupContent.dispose()
    record.popup.remove()
    record.marker.remove()
    records.delete(key)
  }

  const updateRecordLabel = (record: LiveBusMarkerRecord, positionStatus: LiveBusPositionStatus): void => {
    const routeName = transitData?.index.routeById.get(record.vehicle.routeId)?.name ?? record.vehicle.routeId
    const nextStop = getNextStop(
      record.vehicle.routeId,
      record.acceptedBaseline?.progressMeters ?? null,
    )
    updateMarkerLabel(record.element, routeName, record.vehicle, nextStop, positionStatus)
  }

  const scheduleLifecycle = (key: string, record: LiveBusMarkerRecord): void => {
    clearTimer(record.staleTimer)
    clearTimer(record.expiryTimer)
    const now = Date.now()
    const expiresAt = record.acceptedExpiresAtMs ?? Date.parse(record.vehicle.expiresAt)
    const staleAt = expiresAt - STALE_REMAINING_MS

    const positionStatus = record.positionUncertain
      ? 'uncertain'
      : staleAt <= now
        ? 'stale'
        : 'current'
    if (positionStatus !== 'current') {
      record.element.classList.add('live-bus-marker-stale')
    } else {
      record.element.classList.remove('live-bus-marker-stale')
      record.staleTimer = setTimeout(() => {
        if (records.get(key) === record) {
          record.element.classList.add('live-bus-marker-stale')
          updateRecordLabel(record, 'stale')
        }
      }, staleAt - now)
    }
    updateRecordLabel(record, positionStatus)

    record.expiryTimer = setTimeout(() => removeRecord(key), Math.max(0, expiresAt - now))
  }

  const clearRecords = (): void => {
    for (const key of records.keys()) removeRecord(key)
  }

  const rebuildPopupContent = (record: LiveBusMarkerRecord): void => {
    const route = transitData?.index.routeById.get(record.vehicle.routeId)
    const routeName = route?.name ?? record.vehicle.routeId
    const nextStop = getNextStop(
      record.vehicle.routeId,
      record.acceptedBaseline?.progressMeters ?? null,
    )
    record.popupContent.dispose()
    record.popupContent = createLiveBusPopupContent(
      routeName,
      record.vehicle,
      nextStop,
      route?.color,
      () => record.popup.remove(),
      onSelectStop,
    )
    record.popup.setDOMContent(record.popupContent.element)
    record.popupDirty = false
  }

  const updateRecord = (
    record: LiveBusMarkerRecord,
    vehicle: ShuttleVehiclePosition,
    routeCoordinates: readonly TransitGeoJsonPosition[] | null,
  ): void => {
    const now = Date.now()
    const previousRouteCoordinates = record.routeCoordinates
    const sameRoute = record.vehicle.routeId === vehicle.routeId &&
      previousRouteCoordinates === routeCoordinates
    const nextObservedAt = Date.parse(vehicle.observedAt)
    const baseline = record.acceptedBaseline

    if (
      baseline &&
      nextObservedAt <= baseline.observedAtMs &&
      vehicle.lng === record.vehicle.lng &&
      vehicle.lat === record.vehicle.lat
    ) return

    const match = routeCoordinates
      ? matchVehicleRoutePosition(
        [vehicle.lng, vehicle.lat],
        vehicle.headingDegrees,
        routeCoordinates,
        baseline,
        nextObservedAt,
        routeMatchingOptions,
      )
      : null
    if (match?.kind === 'rejected') {
      stopAnimation(record)
      cancelAnimationTickIfIdle()
      const acceptedPosition = record.routeCoordinates && baseline
        ? interpolateRoutePosition(
          record.routeCoordinates,
          baseline.progressMeters,
          baseline.progressMeters,
          0,
        )
        : null
      if (acceptedPosition) {
        record.progressMeters = acceptedPosition.progressMeters
        record.marker.setLngLat(toMutableCoordinate(acceptedPosition.coordinate))
      }
      record.positionUncertain = true
      record.element.classList.add('live-bus-marker-stale')
      updateRecordLabel(record, 'uncertain')
      return
    }

    const routePosition = match?.kind === 'matched' ? match.position : null
    const progressDeltaMeters = match?.kind === 'matched' && match.continuity === 'continuous'
      ? match.progressDeltaMeters
      : null
    const previousPosition = previousRouteCoordinates && record.animation
      ? interpolateRoutePosition(
        previousRouteCoordinates,
        record.animation.fromProgressMeters,
        record.animation.toProgressMeters,
        (now - record.animation.startedAt) / record.animation.durationMs,
        record.animation.progressDeltaMeters,
      )
      : previousRouteCoordinates && record.progressMeters !== null
        ? interpolateRoutePosition(
          previousRouteCoordinates,
          record.progressMeters,
          record.progressMeters,
          0,
        )
        : null
    const observedInterval = baseline === null
      ? Number.NaN
      : nextObservedAt - baseline.observedAtMs
    const durationMs = Number.isFinite(observedInterval) && observedInterval > 0
      ? Math.min(observedInterval, SHUTTLE_VEHICLE_REFRESH_INTERVAL_MS)
      : SHUTTLE_VEHICLE_REFRESH_INTERVAL_MS
    const route = transitData?.index.routeById.get(vehicle.routeId)
    const routeName = route?.name ?? vehicle.routeId
    const nextStop = getNextStop(vehicle.routeId, routePosition?.progressMeters ?? null)

    stopAnimation(record)
    cancelAnimationTickIfIdle()
    record.positionUncertain = false
    record.vehicle = vehicle
    record.routeCoordinates = routeCoordinates
    record.acceptedBaseline = routePosition
      ? { progressMeters: routePosition.progressMeters, observedAtMs: nextObservedAt }
      : null
    record.acceptedExpiresAtMs = Date.parse(vehicle.expiresAt)
    record.element.dataset.loadLevel = vehicle.load
    updateMarkerRouteColor(record.element, route?.color)
    updateMarkerHeading(record.element, vehicle.headingDegrees, map.getBearing())
    updateMarkerLabel(record.element, routeName, vehicle, nextStop)
    if (record.popupOpen) {
      record.popupContent.dispose()
      record.popupContent = createLiveBusPopupContent(routeName, vehicle, nextStop, route?.color, () => record.popup.remove(), onSelectStop)
      record.popup.setDOMContent(record.popupContent.element)
      record.popupDirty = false
    } else {
      record.popupDirty = true
    }

    if (
      sameRoute &&
      progressDeltaMeters !== null &&
      routeCoordinates &&
      previousPosition &&
      routePosition &&
      !prefersReducedMotion() &&
      typeof requestAnimationFrame === 'function'
    ) {
      record.progressMeters = previousPosition.progressMeters
      record.marker.setLngLat(toMutableCoordinate(previousPosition.coordinate))
      record.animation = {
        fromProgressMeters: previousPosition.progressMeters,
        toProgressMeters: routePosition.progressMeters,
        progressDeltaMeters,
        startedAt: now,
        durationMs,
      }
      scheduleAnimationTick()
      return
    }

    record.progressMeters = routePosition?.progressMeters ?? null
    record.marker.setLngLat(routePosition ? toMutableCoordinate(routePosition.coordinate) : [vehicle.lng, vehicle.lat])
  }

  const applyVehicles = (): void => {
    if (disposed || !visible) {
      clearRecords()
      return
    }

    const now = Date.now()
    const seen = new Set<string>()
    for (const vehicle of activeVehicles) {
      const expiresAt = Date.parse(vehicle.expiresAt)
      if (!Number.isFinite(expiresAt) || expiresAt <= now) continue
      const key = vehicleKey(vehicle)
      seen.add(key)
      const routeCoordinates = routeCoordinatesById.get(vehicle.routeId) ?? null
      const existing = records.get(key)
      if (existing) {
        updateRecord(existing, vehicle, routeCoordinates)
        scheduleLifecycle(key, existing)
        continue
      }

      const match = routeCoordinates
        ? matchVehicleRoutePosition(
          [vehicle.lng, vehicle.lat],
          vehicle.headingDegrees,
          routeCoordinates,
          null,
          Date.parse(vehicle.observedAt),
          routeMatchingOptions,
        )
        : null
      const routePosition = match?.kind === 'matched' ? match.position : null
      const route = transitData?.index.routeById.get(vehicle.routeId)
      const routeName = route?.name ?? vehicle.routeId
      const nextStop = getNextStop(vehicle.routeId, routePosition?.progressMeters ?? null)
      const element = createMarkerElement(vehicle, routeName, nextStop, route?.color, map.getBearing())
      const popup = new Popup({
        className: 'live-bus-popup',
        closeButton: false,
        offset: 18,
        maxWidth: 'none',
      })
      const popupContent = createLiveBusPopupContent(routeName, vehicle, nextStop, route?.color, () => popup.remove(), onSelectStop)
      popup.setDOMContent(popupContent.element)
      const unregisterPopup = popupCoordinator.register(popup)
      const record: LiveBusMarkerRecord = {
        marker: new Marker({ element, anchor: 'center', rotationAlignment: 'viewport', pitchAlignment: 'viewport' })
          .setLngLat(routePosition ? toMutableCoordinate(routePosition.coordinate) : [vehicle.lng, vehicle.lat])
          .setPopup(popup)
          .addTo(map),
        element,
        popup,
        popupContent,
        unregisterPopup,
        disposePopupListeners: () => undefined,
        popupOpen: false,
        popupDirty: false,
        vehicle,
        routeCoordinates,
        progressMeters: routePosition?.progressMeters ?? null,
        acceptedBaseline: routePosition
          ? { progressMeters: routePosition.progressMeters, observedAtMs: Date.parse(vehicle.observedAt) }
          : null,
        acceptedExpiresAtMs: Date.parse(vehicle.expiresAt),
        positionUncertain: false,
        animation: null,
        staleTimer: null,
        expiryTimer: null,
      }
      const handlePopupOpen = (): void => {
        record.popupOpen = true
        if (record.popupDirty) rebuildPopupContent(record)
      }
      const handlePopupClose = (): void => {
        record.popupOpen = false
      }
      popup.on('open', handlePopupOpen)
      popup.on('close', handlePopupClose)
      record.disposePopupListeners = () => {
        popup.off('open', handlePopupOpen)
        popup.off('close', handlePopupClose)
      }
      records.set(key, record)
      scheduleLifecycle(key, record)
    }

    for (const key of records.keys()) {
      if (!seen.has(key)) removeRecord(key)
    }
  }

  return {
    setTransitData(data) {
      transitData = data
      routeCoordinatesById.clear()
      if (data.geometry) {
        for (const feature of data.geometry.features) {
          routeCoordinatesById.set(feature.properties.routeId, feature.geometry.coordinates)
        }
      }
      precomputeRouteStops()
      applyVehicles()
    },

    setVehicles(vehicles, nextVisible) {
      activeVehicles = vehicles
      visible = nextVisible
      applyVehicles()
    },

    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationTick()
      map.off('rotate', updateHeadings)
      clearRecords()
      popupCoordinator.dispose()
    },
  }
}
