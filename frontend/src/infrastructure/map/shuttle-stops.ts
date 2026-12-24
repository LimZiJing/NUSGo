import {
  Marker,
  Popup,
  type CircleLayerSpecification,
  type FilterSpecification,
  type Map as MapLibreMap,
  type MapMouseEvent,
  type SymbolLayerSpecification,
} from 'maplibre-gl'
import type { TransitStop } from '@nusgo/shared/transit/types'
import { getOverlayPalette, type OverlayPalette } from './overlay-theme'
import {
  STOP_LABEL_SIGN_LAYOUT,
  addStopLabelSignImage,
  removeStopLabelSignImage,
} from './stop-label-sign'
import type { TripEndpoint, TripEndpointRole } from '../../domain/trip/types'
import { createBusStopPopupContent, type PopupContent } from './popup'

export const BUS_STOP_MIN_ZOOM = 14
export const BUS_STOP_SOURCE_ID = 'shuttle-stops'
export const BUS_STOP_SHADOW_LAYER_ID = 'shuttle-stop-shadows'
export const BUS_STOP_HALO_LAYER_ID = 'shuttle-stop-halos'
export const BUS_STOP_CIRCLE_LAYER_ID = 'shuttle-stop-circles'
/** Lowest stop layer: insert route lines before it so they never strike through a stop. */
export const BUS_STOP_BOTTOM_LAYER_ID = BUS_STOP_SHADOW_LAYER_ID
// Selected, Journey and focused stop names sit in their own layer above the rest so MapLibre
// places them first; a dimmed neighbour can then never hide the label the rider is looking at.
export const BUS_STOP_INACTIVE_LABEL_LAYER_ID = 'shuttle-stop-inactive-labels'
export const BUS_STOP_ACTIVE_LABEL_LAYER_ID = 'shuttle-stop-active-labels'
export const BUS_STOP_OBSTACLE_LAYER_ID = 'shuttle-stop-obstacles'
export const BUS_STOP_OBSTACLE_IMAGE_ID = 'shuttle-stop-obstacle'
// Exactly the stop circle (including border) so a label never collides with its own circle;
// any larger box, or the default 2px icon-padding, reaches the label's own box and suppresses it.
export const BUS_STOP_OBSTACLE_SIZE = 14
/** Every stop layer a map click can hit, bottom to top. Shadows and halos are decoration. */
export const BUS_STOP_LAYER_IDS = [
  BUS_STOP_CIRCLE_LAYER_ID,
  BUS_STOP_INACTIVE_LABEL_LAYER_ID,
  BUS_STOP_ACTIVE_LABEL_LAYER_ID,
] as const
export const BUS_STOP_LABEL_TEXT_SIZE = 12
// In ems. The sign plate reaches about 5px past the text towards the stop, so a
// smaller offset makes it collide with the obstacle and hides every label.
export const BUS_STOP_LABEL_RADIAL_OFFSET = 1.4
export const BUS_STOP_INACTIVE_OPACITY = 0.2
const BUS_STOP_SHADOW_COLOUR = '#0f172a'

export interface JourneyStopRoute {
  readonly routeId: string
  readonly routeName: string
  readonly color: string
}

export const BUS_STOP_LABEL_LAYOUT: SymbolLayerSpecification['layout'] = {
  'text-variable-anchor': ['top', 'bottom'],
  'text-radial-offset': BUS_STOP_LABEL_RADIAL_OFFSET,
  ...STOP_LABEL_SIGN_LAYOUT,
  'text-field': ['get', 'shortName'],
  'text-font': ['Noto Sans Bold'],
  'text-padding': 2,
  'text-size': BUS_STOP_LABEL_TEXT_SIZE,
  'text-allow-overlap': false,
  'text-ignore-placement': false,
}

// Circle layers are not collision obstacles for MapLibre placement, so this invisible icon layer
// stands in for the stop circles. Placement runs top-down, so it sits above the label layers and
// its icons are placed first, making the labels avoid the circles.
export const BUS_STOP_OBSTACLE_LAYER: SymbolLayerSpecification = {
  id: BUS_STOP_OBSTACLE_LAYER_ID,
  type: 'symbol',
  source: BUS_STOP_SOURCE_ID,
  minzoom: BUS_STOP_MIN_ZOOM,
  layout: {
    'icon-image': BUS_STOP_OBSTACLE_IMAGE_ID,
    'icon-padding': 0,
    'icon-allow-overlap': true,
    'icon-ignore-placement': false,
  },
}

function createTransparentObstacleImage(): {
  width: number
  height: number
  data: Uint8Array
} {
  return {
    width: BUS_STOP_OBSTACLE_SIZE,
    height: BUS_STOP_OBSTACLE_SIZE,
    data: new Uint8Array(BUS_STOP_OBSTACLE_SIZE * BUS_STOP_OBSTACLE_SIZE * 4),
  }
}

export function getBusStopLabelFilters(
  activeStopIds: ReadonlySet<string>,
): { active: FilterSpecification; inactive: FilterSpecification | null } {
  const active: FilterSpecification = [
    'in',
    ['get', 'stopId'],
    ['literal', Array.from(activeStopIds).sort()],
  ]
  if (activeStopIds.size === 0) return { active, inactive: null }
  return { active, inactive: ['!', active] as FilterSpecification }
}

type BusStopFeatureProperties = {
  stopId: string
  shortName: string
  longName: string
}

type BusStopFeature = {
  type: 'Feature'
  id: string
  properties: BusStopFeatureProperties
  geometry: {
    type: 'Point'
    coordinates: [number, number]
  }
}

export type BusStopGeoJson = {
  type: 'FeatureCollection'
  features: BusStopFeature[]
}

function isFiniteStop(stop: TransitStop): boolean {
  return Number.isFinite(stop.longitude) && Number.isFinite(stop.latitude)
}

export function createBusStopGeoJson(stops: readonly TransitStop[]): BusStopGeoJson {
  return {
    type: 'FeatureCollection',
    features: stops.filter(isFiniteStop).map((stop) => ({
      type: 'Feature',
      id: stop.id,
      properties: {
        stopId: stop.id,
        shortName: stop.shortName || stop.longName,
        longName: stop.longName,
      },
      geometry: {
        type: 'Point',
        coordinates: [stop.longitude, stop.latitude],
      },
    })),
  }
}

export function isBusStopVisible(
  zoom: number,
  isSelected: boolean,
  isFocused: boolean,
): boolean {
  return zoom >= BUS_STOP_MIN_ZOOM || isSelected || isFocused
}

type FeatureStateExpression = unknown

function featureFlag(name: string): FeatureStateExpression {
  return ['boolean', ['feature-state', name], false]
}

function hasFeatureColour(flag: string, colour: string, fallback: string): FeatureStateExpression {
  return ['case', featureFlag(flag), ['feature-state', colour], fallback]
}

/** Fades `baseOpacity` for dimmed stops and hides stops below the minimum zoom. */
function opacityExpression(baseOpacity: FeatureStateExpression = 1): FeatureStateExpression {
  const visibleOpacity: FeatureStateExpression = [
    '*',
    baseOpacity,
    ['case', featureFlag('dimmed'), BUS_STOP_INACTIVE_OPACITY, 1],
  ]
  return [
    'step',
    ['zoom'],
    ['case', featureFlag('lowZoomVisible'), visibleOpacity, 0],
    BUS_STOP_MIN_ZOOM,
    visibleOpacity,
  ]
}

/** Picks a shadow or halo value. A Journey changes only a stop's ring and centre, so it has no case here. */
function byEmphasis(selected: unknown, nearby: unknown, other: unknown): FeatureStateExpression {
  return ['case', featureFlag('selected'), selected, featureFlag('nearby'), nearby, other]
}

type CirclePaint = NonNullable<CircleLayerSpecification['paint']>

function ringColourExpression(palette: OverlayPalette): FeatureStateExpression {
  return [
    'case',
    featureFlag('journey'),
    hasFeatureColour('hasJourneyColor', 'journeyColor', palette.stopSelected),
    featureFlag('selected'),
    hasFeatureColour('hasSelectedColor', 'selectedColor', palette.stopSelected),
    featureFlag('nearby'),
    palette.accent,
    palette.stopMarker,
  ]
}

/** A light centre inside a 2px coloured ring, 14px across. MapLibre adds the stroke outside the radius. */
export function createBusStopCirclePaint(palette: OverlayPalette = getOverlayPalette()): CirclePaint {
  return {
    'circle-radius': 5,
    'circle-stroke-width': 2,
    'circle-color': [
      'case',
      ['any', featureFlag('journey'), featureFlag('selected')],
      palette.stopSelectedSurface,
      palette.stopSurface,
    ] as CirclePaint['circle-color'],
    'circle-stroke-color': ringColourExpression(palette) as CirclePaint['circle-stroke-color'],
    'circle-opacity': opacityExpression() as CirclePaint['circle-opacity'],
    'circle-stroke-opacity': opacityExpression() as CirclePaint['circle-stroke-opacity'],
  }
}

/** Drop shadow below each stop. A nearby stop has its glow instead. */
function createBusStopShadowPaint(): CirclePaint {
  return {
    'circle-color': BUS_STOP_SHADOW_COLOUR,
    'circle-radius': byEmphasis(9, 0, 8.5) as CirclePaint['circle-radius'],
    'circle-blur': 0.4,
    'circle-translate': [0, 1],
    'circle-opacity': opacityExpression(byEmphasis(0.55, 0, 0.45)) as CirclePaint['circle-opacity'],
  }
}

/** A 3px accent glow around nearby stops and a 1px white outline around stops on the selected route. */
function createBusStopHaloPaint(palette: OverlayPalette = getOverlayPalette()): CirclePaint {
  return {
    'circle-color': byEmphasis('#ffffff', palette.accent, 'rgba(0, 0, 0, 0)') as CirclePaint['circle-color'],
    'circle-radius': byEmphasis(8, 10, 0) as CirclePaint['circle-radius'],
    'circle-opacity': opacityExpression(byEmphasis(0.9, 0.35, 0)) as CirclePaint['circle-opacity'],
  }
}

export function createBusStopLabelPaint(
  palette: OverlayPalette = getOverlayPalette(),
): NonNullable<SymbolLayerSpecification['paint']> {
  return {
    // Building names are plain dark text on a pale halo. A stop name swaps those two colours: the
    // text colour fills a sign plate and the halo colour letters it, so the two never look alike.
    'icon-color': [
      'case',
      ['all', featureFlag('dimmed'), featureFlag('journey')],
      palette.stopTextMuted,
      palette.stopText,
    ] as NonNullable<SymbolLayerSpecification['paint']>['icon-color'],
    'icon-halo-color': [
      'case',
      featureFlag('dimmed'),
      palette.stopHaloFaded,
      palette.stopHalo,
    ] as NonNullable<SymbolLayerSpecification['paint']>['icon-halo-color'],
    'icon-halo-width': 1,
    'icon-opacity': opacityExpression() as NonNullable<SymbolLayerSpecification['paint']>['icon-opacity'],
    'text-color': palette.stopHalo,
    'text-opacity': opacityExpression() as NonNullable<SymbolLayerSpecification['paint']>['text-opacity'],
  }
}

function createBusStopCircleLayer(id: string, paint: CirclePaint): CircleLayerSpecification {
  return { id, type: 'circle', source: BUS_STOP_SOURCE_ID, paint }
}

function createBusStopLabelLayer(id: string, palette: OverlayPalette): SymbolLayerSpecification {
  return {
    id,
    type: 'symbol',
    source: BUS_STOP_SOURCE_ID,
    layout: BUS_STOP_LABEL_LAYOUT,
    paint: createBusStopLabelPaint(palette),
  }
}

type BusStopFeatureState = {
  selected: boolean
  journey: boolean
  nearby: boolean
  dimmed: boolean
  lowZoomVisible: boolean
  disabled: boolean
  hasSelectedColor: boolean
  selectedColor: string
  hasJourneyColor: boolean
  journeyColor: string
}

type ShuttleStopState = {
  readonly map: MapLibreMap
  selectedStopIds: ReadonlySet<string> | null
  selectedRouteColor: string | null
  nearbyStopIds: ReadonlySet<string>
  journeyStopRoutes: ReadonlyMap<string, readonly JourneyStopRoute[]> | null
  selectedStopId: string | null
  pinVisible: boolean
  focusedStopIds: Set<string>
}

export interface ShuttleStopMarkers {
  openStopPopup(stopId: string): boolean
  dismissPopup(): boolean
  setStopsPin(stopId: string | null, visible: boolean): boolean
  setSelection(selectedStopIds: readonly string[] | null, selectedRouteColor?: string | null): void
  setNearbyHighlight(stopIds: readonly string[]): void
  setJourneyStops(stopRoutes: ReadonlyMap<string, readonly JourneyStopRoute[]> | null): void
  /** Recolours the stop layers after the document theme changes. */
  refreshTheme(): void
  dispose(): void
}

function getJourneyStopColor(routes: readonly JourneyStopRoute[] | null): string {
  return routes?.find(({ color }) => color.length > 0)?.color ?? ''
}

function readFeatureStopId(feature: {
  readonly id?: string | number
  readonly properties?: Record<string, unknown>
}): string | null {
  const stopId = feature.properties?.stopId
  if (typeof stopId === 'string') return stopId
  if (typeof feature.id === 'string') return feature.id
  if (typeof feature.id === 'number') return String(feature.id)
  return null
}

type StopClickEvent = MapMouseEvent & {
  readonly features?: ReadonlyArray<{
    readonly id?: string | number
    readonly properties?: Record<string, unknown>
  }>
}

/**
 * True when a rendered stop feature is a stop the map currently accepts clicks for: its feature
 * state exists, it is not disabled by a Journey, and it is either zoomed in or kept visible.
 */
export function isStopFeatureClickable(
  map: MapLibreMap,
  feature: { readonly id?: string | number; readonly properties?: Record<string, unknown> },
): boolean {
  const stopId = readFeatureStopId(feature)
  if (stopId === null) return false
  const stopState = map.getFeatureState({ source: BUS_STOP_SOURCE_ID, id: stopId }) as
    Partial<BusStopFeatureState> | null | undefined
  if (!stopState || stopState.disabled) return false
  return map.getZoom() >= BUS_STOP_MIN_ZOOM || stopState.lowZoomVisible === true
}

export function createShuttleStopMarkers(
  map: MapLibreMap,
  busStops: readonly TransitStop[],
  onSetEndpoint?: (role: TripEndpointRole, endpoint: TripEndpoint) => void,
  onStopSelected?: (stopId: string) => boolean,
  routeColors: ReadonlyMap<string, string> = new globalThis.Map(),
): ShuttleStopMarkers {
  const finiteStops = busStops.filter(isFiniteStop)
  const stopById = new Map(finiteStops.map((stop) => [stop.id, stop] as const))
  const palette = getOverlayPalette()
  // MapLibre's default -14 px offset places the pin tip on the stop coordinate.
  const stopsPinMarker = new Marker({ color: '#64748b' })
  stopsPinMarker.getElement().style.pointerEvents = 'none'
  stopsPinMarker.getElement().setAttribute('aria-hidden', 'true')
  const state: ShuttleStopState = {
    map,
    selectedStopIds: null,
    selectedRouteColor: null,
    nearbyStopIds: new Set<string>(),
    journeyStopRoutes: null,
    selectedStopId: null,
    pinVisible: false,
    focusedStopIds: new Set<string>(),
  }
  const featureStates = new Map<string, BusStopFeatureState>()
  const appliedStateKeys = new Map<string, string>()
  let popup: Popup | null = null
  let popupContent: PopupContent | null = null
  let currentPopupStopId: string | null = null
  let disposed = false

  const ownsSource = !map.getSource(BUS_STOP_SOURCE_ID)
  const ownsShadowLayer = !map.getLayer(BUS_STOP_SHADOW_LAYER_ID)
  const ownsHaloLayer = !map.getLayer(BUS_STOP_HALO_LAYER_ID)
  const ownsCircleLayer = !map.getLayer(BUS_STOP_CIRCLE_LAYER_ID)
  const ownsInactiveLabelLayer = !map.getLayer(BUS_STOP_INACTIVE_LABEL_LAYER_ID)
  const ownsActiveLabelLayer = !map.getLayer(BUS_STOP_ACTIVE_LABEL_LAYER_ID)
  const ownsObstacleLayer = !map.getLayer(BUS_STOP_OBSTACLE_LAYER_ID)
  const ownsSignImage = addStopLabelSignImage(map)
  const ownsObstacleImage = !map.hasImage(BUS_STOP_OBSTACLE_IMAGE_ID)

  if (ownsSource) {
    map.addSource(BUS_STOP_SOURCE_ID, {
      type: 'geojson',
      data: createBusStopGeoJson(finiteStops),
      promoteId: 'stopId',
    })
  }
  if (ownsShadowLayer) {
    map.addLayer(createBusStopCircleLayer(BUS_STOP_SHADOW_LAYER_ID, createBusStopShadowPaint()))
  }
  if (ownsHaloLayer) {
    map.addLayer(createBusStopCircleLayer(BUS_STOP_HALO_LAYER_ID, createBusStopHaloPaint(palette)))
  }
  if (ownsCircleLayer) {
    map.addLayer(createBusStopCircleLayer(BUS_STOP_CIRCLE_LAYER_ID, createBusStopCirclePaint(palette)))
  }
  if (ownsInactiveLabelLayer) map.addLayer(createBusStopLabelLayer(BUS_STOP_INACTIVE_LABEL_LAYER_ID, palette))
  if (ownsActiveLabelLayer) map.addLayer(createBusStopLabelLayer(BUS_STOP_ACTIVE_LABEL_LAYER_ID, palette))
  if (ownsObstacleImage) map.addImage(BUS_STOP_OBSTACLE_IMAGE_ID, createTransparentObstacleImage())
  // Added last so it sits on top of the label layers and reserves the stop circles first.
  if (ownsObstacleLayer) map.addLayer(BUS_STOP_OBSTACLE_LAYER)
  let appliedLabelFilterKey: string | null = null

  const getActiveLabelStopIds = (): Set<string> => {
    const activeStopIds = new Set<string>()
    if (state.journeyStopRoutes !== null) {
      for (const stopId of state.journeyStopRoutes.keys()) activeStopIds.add(stopId)
    } else if (state.selectedStopIds !== null) {
      for (const stopId of state.selectedStopIds) activeStopIds.add(stopId)
    }
    for (const stopId of state.focusedStopIds) activeStopIds.add(stopId)
    if (state.pinVisible && state.selectedStopId !== null) activeStopIds.add(state.selectedStopId)
    return activeStopIds
  }

  const updateLabelFilters = (): void => {
    const activeStopIds = getActiveLabelStopIds()
    const key = Array.from(activeStopIds).sort().join('|')
    if (key === appliedLabelFilterKey) return
    appliedLabelFilterKey = key
    const filters = getBusStopLabelFilters(activeStopIds)
    if (map.getLayer(BUS_STOP_ACTIVE_LABEL_LAYER_ID)) {
      map.setFilter(BUS_STOP_ACTIVE_LABEL_LAYER_ID, filters.active)
    }
    if (map.getLayer(BUS_STOP_INACTIVE_LABEL_LAYER_ID)) {
      map.setFilter(BUS_STOP_INACTIVE_LABEL_LAYER_ID, filters.inactive)
    }
  }

  const computeStopState = (stopId: string): BusStopFeatureState => {
    const journeyRoutes = state.journeyStopRoutes?.get(stopId) ?? null
    const journey = journeyRoutes !== null
    const journeyActive = state.journeyStopRoutes !== null
    const routeSelected = journeyActive || state.selectedStopIds !== null
    const isRouteSelected = journeyActive
      ? journey
      : state.selectedStopIds?.has(stopId) ?? false
    const isContextSelected = state.pinVisible && state.selectedStopId === stopId
    const isSelected = isRouteSelected || isContextSelected
    const isFocused = state.focusedStopIds.has(stopId) || isContextSelected
    const dimmed = routeSelected && !isSelected && !isFocused
    const disabled = journeyActive && !isSelected && !isFocused
    const selectedColor = journeyActive || (isContextSelected && !isRouteSelected)
      ? ''
      : state.selectedRouteColor ?? ''
    const journeyColor = getJourneyStopColor(journeyRoutes)
    return {
      selected: isSelected,
      journey,
      nearby: state.nearbyStopIds.has(stopId),
      dimmed,
      lowZoomVisible: journeyActive || (routeSelected && isSelected) || isFocused,
      disabled,
      hasSelectedColor: isSelected && selectedColor.length > 0,
      selectedColor,
      hasJourneyColor: journey && journeyColor.length > 0,
      journeyColor,
    }
  }

  const disposePopupContent = (): void => {
    popupContent?.dispose()
    popupContent = null
  }

  const handlePopupClose = (): void => {
    if (disposed) {
      disposePopupContent()
      return
    }
    const closedId = currentPopupStopId
    currentPopupStopId = null
    disposePopupContent()
    if (closedId !== null) {
      state.focusedStopIds.delete(closedId)
      updatePresentation()
    }
  }

  const ensurePopup = (): Popup => {
    if (popup) return popup
    // MapLibre's default closeOnClick listener runs after ours in the same click and would close
    // a popup opened for the stop just tapped, so clicks are closed here explicitly instead.
    popup = new Popup({ closeButton: false, offset: 24, closeOnClick: false })
    popup.on('close', handlePopupClose)
    return popup
  }

  function updatePresentation(): void {
    if (disposed) return
    if (currentPopupStopId !== null && computeStopState(currentPopupStopId).disabled) {
      currentPopupStopId = null
      disposePopupContent()
      if (popup?.isOpen()) popup.remove()
    }

    for (const stop of finiteStops) {
      const nextState = computeStopState(stop.id)
      featureStates.set(stop.id, nextState)
      const key = JSON.stringify(nextState)
      if (appliedStateKeys.get(stop.id) === key) continue
      map.setFeatureState({ source: BUS_STOP_SOURCE_ID, id: stop.id }, nextState)
      appliedStateKeys.set(stop.id, key)
    }
    updateLabelFilters()
  }

  function openStopPopupInternal(stopId: string): boolean {
    const stop = stopById.get(stopId)
    if (!stop) return false
    if (currentPopupStopId !== null && currentPopupStopId !== stopId) {
      state.focusedStopIds.delete(currentPopupStopId)
    }
    currentPopupStopId = stopId
    state.focusedStopIds.add(stopId)
    updatePresentation()
    const nextContent = createBusStopPopupContent(stop, onSetEndpoint, routeColors)
    disposePopupContent()
    popupContent = nextContent
    const activePopup = ensurePopup()
    activePopup.setLngLat([stop.longitude, stop.latitude]).setDOMContent(nextContent.element)
    if (!activePopup.isOpen()) activePopup.addTo(map)
    return true
  }

  const isStopClickable = (stopId: string): boolean => {
    const stopState = featureStates.get(stopId)
    if (!stopState || stopState.disabled) return false
    return map.getZoom() >= BUS_STOP_MIN_ZOOM || stopState.lowZoomVisible
  }

  const handleStopClick = (event: StopClickEvent): void => {
    if (disposed) return
    const target = event.originalEvent?.target
    if (typeof Element !== 'undefined' && target instanceof Element && target.closest(
      '.maplibregl-marker, .maplibregl-popup, .maplibregl-control, .maplibregl-ctrl, .location-control',
    )) return
    const closePopupForMapClick = (): void => {
      if (popup?.isOpen()) popup.remove()
    }
    const layers = BUS_STOP_LAYER_IDS.filter((layerId) => map.getLayer(layerId))
    if (layers.length === 0) {
      closePopupForMapClick()
      return
    }
    const features = event.features ?? map.queryRenderedFeatures(event.point, { layers })
    const feature = features.find((candidate) => readFeatureStopId(candidate) !== null)
    const stopId = feature ? readFeatureStopId(feature) : null
    if (stopId === null || !stopById.has(stopId) || !isStopClickable(stopId)) {
      closePopupForMapClick()
      return
    }
    if (onStopSelected?.(stopId)) return
    if (currentPopupStopId === stopId && popup?.isOpen()) {
      popup.remove()
      return
    }
    openStopPopupInternal(stopId)
  }

  map.on('click', handleStopClick)
  updatePresentation()

  return {
    openStopPopup(stopId) {
      if (disposed) return false
      return openStopPopupInternal(stopId)
    },
    dismissPopup() {
      if (disposed || !popup?.isOpen()) return false
      popup.remove()
      return true
    },
    setStopsPin(stopId, visible) {
      if (disposed) return false
      if (stopId !== null && !stopById.has(stopId)) return false
      state.selectedStopId = stopId
      state.pinVisible = visible
      if (visible && stopId !== null) {
        const stop = stopById.get(stopId)
        if (stop) stopsPinMarker.setLngLat([stop.longitude, stop.latitude]).addTo(map)
      } else {
        stopsPinMarker.remove()
      }
      updatePresentation()
      return true
    },
    setSelection(selectedStopIds, selectedRouteColor = null) {
      if (disposed) return
      state.selectedStopIds = selectedStopIds === null ? null : new Set(selectedStopIds)
      state.selectedRouteColor = selectedRouteColor
      updatePresentation()
    },
    setNearbyHighlight(stopIds) {
      if (disposed) return
      const nextIds = new Set(stopIds)
      const unchanged = nextIds.size === state.nearbyStopIds.size &&
        [...nextIds].every((stopId) => state.nearbyStopIds.has(stopId))
      if (unchanged) return
      state.nearbyStopIds = nextIds
      updatePresentation()
    },
    setJourneyStops(stopRoutes) {
      if (disposed) return
      if (stopRoutes !== null) state.focusedStopIds.clear()
      state.journeyStopRoutes = stopRoutes === null
        ? null
        : new Map(Array.from(
          stopRoutes.entries(),
          ([stopId, routes]) => [stopId, [...routes]],
        ))
      updatePresentation()
    },
    refreshTheme() {
      if (disposed) return
      const nextPalette = getOverlayPalette()
      if (map.getLayer(BUS_STOP_HALO_LAYER_ID)) {
        const paint = createBusStopHaloPaint(nextPalette)
        map.setPaintProperty(BUS_STOP_HALO_LAYER_ID, 'circle-color', paint['circle-color'])
      }
      if (map.getLayer(BUS_STOP_CIRCLE_LAYER_ID)) {
        const paint = createBusStopCirclePaint(nextPalette)
        map.setPaintProperty(BUS_STOP_CIRCLE_LAYER_ID, 'circle-color', paint['circle-color'])
        map.setPaintProperty(BUS_STOP_CIRCLE_LAYER_ID, 'circle-stroke-color', paint['circle-stroke-color'])
        map.setPaintProperty(BUS_STOP_CIRCLE_LAYER_ID, 'circle-opacity', paint['circle-opacity'])
        map.setPaintProperty(BUS_STOP_CIRCLE_LAYER_ID, 'circle-stroke-opacity', paint['circle-stroke-opacity'])
      }
      if (map.getLayer(BUS_STOP_ACTIVE_LABEL_LAYER_ID)) {
        const paint = createBusStopLabelPaint(nextPalette)
        map.setPaintProperty(BUS_STOP_ACTIVE_LABEL_LAYER_ID, 'icon-color', paint['icon-color'])
        map.setPaintProperty(BUS_STOP_ACTIVE_LABEL_LAYER_ID, 'icon-halo-color', paint['icon-halo-color'])
        map.setPaintProperty(BUS_STOP_ACTIVE_LABEL_LAYER_ID, 'text-color', paint['text-color'])
        map.setPaintProperty(BUS_STOP_ACTIVE_LABEL_LAYER_ID, 'text-opacity', paint['text-opacity'])
      }
      if (map.getLayer(BUS_STOP_INACTIVE_LABEL_LAYER_ID)) {
        const paint = createBusStopLabelPaint(nextPalette)
        map.setPaintProperty(BUS_STOP_INACTIVE_LABEL_LAYER_ID, 'icon-color', paint['icon-color'])
        map.setPaintProperty(BUS_STOP_INACTIVE_LABEL_LAYER_ID, 'icon-halo-color', paint['icon-halo-color'])
        map.setPaintProperty(BUS_STOP_INACTIVE_LABEL_LAYER_ID, 'text-color', paint['text-color'])
        map.setPaintProperty(BUS_STOP_INACTIVE_LABEL_LAYER_ID, 'text-opacity', paint['text-opacity'])
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      map.off('click', handleStopClick)
      stopsPinMarker.remove()
      popup?.off('close', handlePopupClose)
      disposePopupContent()
      if (popup?.isOpen()) popup.remove()
      popup = null
      if (ownsObstacleLayer && map.getLayer(BUS_STOP_OBSTACLE_LAYER_ID)) {
        map.removeLayer(BUS_STOP_OBSTACLE_LAYER_ID)
      }
      if (ownsSignImage) removeStopLabelSignImage(map)
      if (ownsObstacleImage && map.hasImage(BUS_STOP_OBSTACLE_IMAGE_ID)) {
        map.removeImage(BUS_STOP_OBSTACLE_IMAGE_ID)
      }
      if (ownsActiveLabelLayer && map.getLayer(BUS_STOP_ACTIVE_LABEL_LAYER_ID)) {
        map.removeLayer(BUS_STOP_ACTIVE_LABEL_LAYER_ID)
      }
      if (ownsInactiveLabelLayer && map.getLayer(BUS_STOP_INACTIVE_LABEL_LAYER_ID)) {
        map.removeLayer(BUS_STOP_INACTIVE_LABEL_LAYER_ID)
      }
      if (ownsCircleLayer && map.getLayer(BUS_STOP_CIRCLE_LAYER_ID)) {
        map.removeLayer(BUS_STOP_CIRCLE_LAYER_ID)
      }
      if (ownsHaloLayer && map.getLayer(BUS_STOP_HALO_LAYER_ID)) {
        map.removeLayer(BUS_STOP_HALO_LAYER_ID)
      }
      if (ownsShadowLayer && map.getLayer(BUS_STOP_SHADOW_LAYER_ID)) {
        map.removeLayer(BUS_STOP_SHADOW_LAYER_ID)
      }
      if (ownsSource && map.getSource(BUS_STOP_SOURCE_ID)) {
        map.removeSource(BUS_STOP_SOURCE_ID)
      }
      featureStates.clear()
      appliedStateKeys.clear()
    },
  }
}
