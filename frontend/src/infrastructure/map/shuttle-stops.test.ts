// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import type { Map as MapLibreMap, Popup } from 'maplibre-gl'
import type { TransitStop } from '@nusgo/shared/transit/types'
import {
  BUS_STOP_ACTIVE_LABEL_LAYER_ID,
  BUS_STOP_CIRCLE_LAYER_ID,
  BUS_STOP_HALO_LAYER_ID,
  BUS_STOP_SHADOW_LAYER_ID,
  BUS_STOP_INACTIVE_LABEL_LAYER_ID,
  BUS_STOP_INACTIVE_OPACITY,
  BUS_STOP_LABEL_LAYOUT,
  BUS_STOP_MIN_ZOOM,
  BUS_STOP_OBSTACLE_IMAGE_ID,
  BUS_STOP_OBSTACLE_LAYER,
  BUS_STOP_OBSTACLE_LAYER_ID,
  BUS_STOP_OBSTACLE_SIZE,
  BUS_STOP_SOURCE_ID,
  createBusStopCirclePaint,
  createBusStopGeoJson,
  createBusStopLabelPaint,
  createShuttleStopMarkers,
  getBusStopLabelFilters,
  isBusStopVisible,
  isStopFeatureClickable,
} from './shuttle-stops'
import { STOP_LABEL_SIGN_IMAGE_ID } from './stop-label-sign'
import { createBusStopPopupContent, createPopupCoordinator } from './popup'

const fakeState = vi.hoisted(() => ({
  popups: [] as FakePopup[],
  addedMarkers: [] as FakeMarker[],
  createdMarkers: 0,
}))

interface FakeMarker {
  readonly options: Record<string, unknown>
  readonly element: HTMLElement
  coordinate: unknown
  readonly remove: ReturnType<typeof vi.fn>
  setLngLat(coordinate: unknown): FakeMarker
  addTo(map?: unknown): FakeMarker
  getElement(): HTMLElement
}

interface FakePopup {
  readonly options: Record<string, unknown>
  open: boolean
  lngLat: unknown
  content: HTMLElement | null
  readonly handlers: Map<string, Set<() => void>>
  readonly remove: ReturnType<typeof vi.fn>
  isOpen(): boolean
  setLngLat(lngLat: unknown): FakePopup
  setDOMContent(content: HTMLElement): FakePopup
  addTo(map?: unknown): FakePopup
  on(event: string, handler: () => void): FakePopup
  off(event: string, handler: () => void): FakePopup
}

vi.mock('maplibre-gl', () => {
  class MockMarker {
    readonly options: Record<string, unknown>
    readonly element: HTMLElement
    coordinate: unknown
    readonly remove = vi.fn(() => this)

    constructor(options: Record<string, unknown> = {}) {
      fakeState.createdMarkers += 1
      this.options = options
      this.element = (options.element as HTMLElement | undefined) ?? document.createElement('div')
    }

    getElement() {
      return this.element
    }

    setLngLat(coordinate: unknown) {
      this.coordinate = coordinate
      return this
    }

    addTo() {
      fakeState.addedMarkers.push(this as unknown as FakeMarker)
      return this
    }
  }

  class MockPopup {
    open = false
    lngLat: unknown = null
    content: HTMLElement | null = null
    readonly handlers = new Map<string, Set<() => void>>()
    readonly remove = vi.fn(() => {
      this.open = false
      this.emit('close')
      return this
    })
    readonly options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
      fakeState.popups.push(this as unknown as FakePopup)
    }

    setLngLat(lngLat: unknown) {
      this.lngLat = lngLat
      return this
    }

    setDOMContent(content: HTMLElement) {
      this.content = content
      return this
    }

    addTo() {
      this.open = true
      this.emit('open')
      return this
    }

    isOpen() {
      return this.open
    }

    on(event: string, handler: () => void) {
      const handlers = this.handlers.get(event) ?? new Set()
      handlers.add(handler)
      this.handlers.set(event, handlers)
      return this
    }

    off(event: string, handler: () => void) {
      this.handlers.get(event)?.delete(handler)
      return this
    }

    emit(event: string) {
      this.handlers.get(event)?.forEach((handler) => handler())
    }
  }

  return { Marker: MockMarker, Popup: MockPopup }
})

function createFakeMap(initial = {}) {
  const sources = new Map<string, Record<string, unknown>>()
  const layers = new Map<string, Record<string, unknown>>()
  const removedSources: string[] = []
  const removedLayers: string[] = []
  const paintCalls: Array<{ id: string; name: string; value: unknown }> = []
  const filterCalls: Array<{ id: string; filter: unknown }> = []
  const images = new Map<string, unknown>()
  const featureStates = new Map<string, Record<string, unknown>>()
  const featureStateCalls: Array<{ source: string; id: string; state: Record<string, unknown> }> = []
  const handlers = new Map<string, Set<(event: unknown) => void>>()
  let renderedFeatures: Array<{ id?: string; properties?: Record<string, unknown> }> = []
  let zoom = 15

  const map = {
    getSource: vi.fn((id: string) => sources.get(id)),
    addSource: vi.fn((id: string, source: Record<string, unknown>) => {
      sources.set(id, source)
    }),
    removeSource: vi.fn((id: string) => {
      sources.delete(id)
      removedSources.push(id)
    }),
    getLayer: vi.fn((id: string) => layers.get(id)),
    hasImage: vi.fn((id: string) => images.has(id)),
    addImage: vi.fn((id: string, image: unknown) => {
      images.set(id, image)
    }),
    removeImage: vi.fn((id: string) => {
      images.delete(id)
    }),
    setFilter: vi.fn((id: string, filter: unknown) => {
      const layer = layers.get(id)
      if (layer) layer.filter = filter
      filterCalls.push({ id, filter })
    }),
    getFeatureState: vi.fn((target: { id: string }) => featureStates.get(String(target.id))),
    addLayer: vi.fn((layer: Record<string, unknown>) => {
      layers.set(String(layer.id), layer)
    }),
    removeLayer: vi.fn((id: string) => {
      layers.delete(id)
      removedLayers.push(id)
    }),
    setPaintProperty: vi.fn((id: string, name: string, value: unknown) => {
      const layer = layers.get(id)
      if (layer) layer.paint = { ...(layer.paint as Record<string, unknown>), [name]: value }
      paintCalls.push({ id, name, value })
    }),
    setFeatureState: vi.fn(
      (target: { source: string; id: string }, state: Record<string, unknown>) => {
        const next = { ...(featureStates.get(target.id) ?? {}), ...state }
        featureStates.set(target.id, next)
        featureStateCalls.push({ source: target.source, id: target.id, state: next })
      },
    ),
    queryRenderedFeatures: vi.fn(() => renderedFeatures),
    getZoom: vi.fn(() => zoom),
    on: vi.fn((event: string, handler: (event: unknown) => void) => {
      const next = handlers.get(event) ?? new Set()
      next.add(handler)
      handlers.set(event, next)
    }),
    off: vi.fn((event: string, handler: (event: unknown) => void) => {
      handlers.get(event)?.delete(handler)
    }),
  } as unknown as MapLibreMap

  return {
    map,
    sources,
    layers,
    removedSources,
    removedLayers,
    paintCalls,
    featureStates,
    featureStateCalls,
    filterCalls,
    images,
    handlers,
    setRenderedFeatures: (features: typeof renderedFeatures) => {
      renderedFeatures = features
    },
    setZoom: (nextZoom: number) => {
      zoom = nextZoom
    },
    fire: (event: string, payload: unknown) => {
      handlers.get(event)?.forEach((handler) => handler(payload))
    },
    ...initial,
  }
}

function clickStop(mapHarness: ReturnType<typeof createFakeMap>, stopId: string) {
  mapHarness.setRenderedFeatures([{ properties: { stopId } }])
  mapHarness.fire('click', {
    point: { x: 10, y: 10 },
    originalEvent: { target: null },
  })
}

const stops: TransitStop[] = [
  {
    id: 'STOP-A',
    longName: 'Central Library',
    shortName: 'Library',
    latitude: 1.3,
    longitude: 103.77,
    services: ['A1'],
  },
  {
    id: 'STOP-B',
    longName: 'University Hall',
    shortName: 'UHall',
    latitude: 1.31,
    longitude: 103.78,
    services: ['A1'],
  },
  {
    id: 'STOP-C',
    longName: 'Invalid coordinates',
    shortName: 'Invalid',
    latitude: Number.NaN,
    longitude: 103.79,
    services: ['A1'],
  },
]

afterEach(() => {
  cleanup()
  fakeState.popups.length = 0
  fakeState.addedMarkers.length = 0
  fakeState.createdMarkers = 0
  delete document.documentElement.dataset.theme
  vi.unstubAllGlobals()
})

describe('createShuttleStopMarkers map layers', () => {
  it('installs one GeoJSON source with circle and symbol layers and no per-stop markers or popups', () => {
    const { stops: canonicalStops } = JSON.parse(readFileSync(
      resolve(process.cwd(), 'public/data/shuttle-network.json'),
      'utf8',
    )) as { stops: TransitStop[] }
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, canonicalStops)

    expect(fakeState.createdMarkers).toBe(1)
    expect(fakeState.addedMarkers).toHaveLength(0)
    expect(fakeState.popups).toHaveLength(0)
    expect(map.sources.get(BUS_STOP_SOURCE_ID)).toMatchObject({
      type: 'geojson',
      promoteId: 'stopId',
    })
    const source = map.sources.get(BUS_STOP_SOURCE_ID) as { data: ReturnType<typeof createBusStopGeoJson> }
    expect(source.data.features).toHaveLength(canonicalStops.length)
    expect(source.data.features[0]).toMatchObject({
      type: 'Feature',
      properties: { stopId: canonicalStops[0].id, shortName: canonicalStops[0].shortName || canonicalStops[0].longName },
      geometry: { type: 'Point', coordinates: [canonicalStops[0].longitude, canonicalStops[0].latitude] },
    })
    expect([...map.layers.keys()]).toEqual([
      BUS_STOP_SHADOW_LAYER_ID,
      BUS_STOP_HALO_LAYER_ID,
      BUS_STOP_CIRCLE_LAYER_ID,
      BUS_STOP_INACTIVE_LABEL_LAYER_ID,
      BUS_STOP_ACTIVE_LABEL_LAYER_ID,
      BUS_STOP_OBSTACLE_LAYER_ID,
    ])
    expect(map.layers.get(BUS_STOP_CIRCLE_LAYER_ID)).toMatchObject({
      type: 'circle',
      source: BUS_STOP_SOURCE_ID,
    })
    expect(map.layers.get(BUS_STOP_CIRCLE_LAYER_ID)?.minzoom).toBeUndefined()
    for (const layerId of [BUS_STOP_INACTIVE_LABEL_LAYER_ID, BUS_STOP_ACTIVE_LABEL_LAYER_ID]) {
      expect(map.layers.get(layerId)).toMatchObject({
        type: 'symbol',
        source: BUS_STOP_SOURCE_ID,
        layout: BUS_STOP_LABEL_LAYOUT,
      })
      expect(map.layers.get(layerId)?.minzoom).toBeUndefined()
    }
    // The obstacle sits above both label layers so MapLibre reserves stop circles first.
    expect(map.layers.get(BUS_STOP_OBSTACLE_LAYER_ID)).toMatchObject(BUS_STOP_OBSTACLE_LAYER)
    expect(map.images.get(BUS_STOP_OBSTACLE_IMAGE_ID)).toMatchObject({
      width: BUS_STOP_OBSTACLE_SIZE,
      height: BUS_STOP_OBSTACLE_SIZE,
    })
    expect(map.map.on).toHaveBeenCalledTimes(1)
    expect(map.map.on).toHaveBeenCalledWith('click', expect.any(Function))
    expect(map.map.on).not.toHaveBeenCalledWith('zoom', expect.any(Function))
    expect(map.map.queryRenderedFeatures).not.toHaveBeenCalled()
    adapter.dispose()
  })

  it('styles stop states with feature-state expressions and lets MapLibre place labels', () => {
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, stops)
    const circle = map.layers.get(BUS_STOP_CIRCLE_LAYER_ID) as {
      paint: Record<string, unknown>
    }
    const label = map.layers.get(BUS_STOP_ACTIVE_LABEL_LAYER_ID) as {
      layout: Record<string, unknown>
      paint: Record<string, unknown>
    }

    expect(circle.paint['circle-radius']).toBe(5)
    expect(circle.paint['circle-stroke-width']).toBe(2)
    expect(JSON.stringify(circle.paint['circle-stroke-color'])).toContain('journeyColor')
    expect(JSON.stringify(circle.paint['circle-stroke-color'])).toContain('selectedColor')
    expect(JSON.stringify(circle.paint['circle-stroke-color'])).toContain('nearby')
    expect(JSON.stringify(circle.paint['circle-opacity'])).toContain('lowZoomVisible')
    expect(JSON.stringify(circle.paint['circle-stroke-opacity'])).toContain('dimmed')
    expect(JSON.stringify(circle.paint['circle-opacity'])).toContain(String(BUS_STOP_MIN_ZOOM))

    expect(label.layout['text-variable-anchor']).toEqual(['top', 'bottom'])
    expect(label.layout['text-radial-offset']).toBeGreaterThanOrEqual(1)
    expect(label.layout['text-size']).toBe(12)
    expect(label.layout['text-allow-overlap']).toBe(false)
    expect(JSON.stringify(label.paint['icon-color'])).toContain('dimmed')
    expect(JSON.stringify(label.paint['icon-halo-color'])).toContain('dimmed')
    expect(label.paint['icon-halo-width']).toBe(1)
    expect(JSON.stringify(label.paint['text-opacity'])).toContain('feature-state')
    adapter.dispose()
  })

  it('updates feature-state for nearby, selection, journey and pin states without zoom loops', () => {
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, stops)

    adapter.setNearbyHighlight(['STOP-A'])
    expect(map.featureStates.get('STOP-A')).toMatchObject({ nearby: true })
    expect(map.featureStates.get('STOP-B')).toMatchObject({ nearby: false })
    const nearbyCalls = map.featureStateCalls.length
    adapter.setNearbyHighlight(['STOP-A'])
    expect(map.featureStateCalls).toHaveLength(nearbyCalls)
    adapter.setNearbyHighlight([])
    expect(map.featureStates.get('STOP-A')).toMatchObject({ nearby: false })

    adapter.setSelection(['STOP-A'], '#e3cf0e')
    expect(map.featureStates.get('STOP-A')).toMatchObject({
      selected: true,
      hasSelectedColor: true,
      selectedColor: '#e3cf0e',
      dimmed: false,
      lowZoomVisible: true,
    })
    expect(map.featureStates.get('STOP-B')).toMatchObject({
      selected: false,
      dimmed: true,
      lowZoomVisible: false,
      disabled: false,
    })

    adapter.setSelection(null)
    expect(map.featureStates.get('STOP-A')).toMatchObject({ selected: false, dimmed: false })
    expect(map.featureStates.get('STOP-B')).toMatchObject({ selected: false, dimmed: false })

    const callsBeforeZoom = map.featureStateCalls.length
    map.setZoom(BUS_STOP_MIN_ZOOM - 1)
    expect(map.featureStateCalls).toHaveLength(callsBeforeZoom)

    adapter.setJourneyStops(new Map([['STOP-A', [{
      routeId: 'A1',
      routeName: 'A1',
      color: '#123456',
    }]]]))
    expect(map.featureStates.get('STOP-A')).toMatchObject({
      journey: true,
      selected: true,
      hasJourneyColor: true,
      journeyColor: '#123456',
      dimmed: false,
      disabled: false,
      lowZoomVisible: true,
    })
    expect(map.featureStates.get('STOP-B')).toMatchObject({
      journey: false,
      selected: false,
      dimmed: true,
      disabled: true,
      lowZoomVisible: true,
    })

    adapter.setJourneyStops(null)
    expect(map.featureStates.get('STOP-A')).toMatchObject({
      journey: false,
      selected: false,
      hasJourneyColor: false,
    })
    expect(map.featureStates.get('STOP-B')).toMatchObject({
      dimmed: false,
      disabled: false,
    })

    expect(adapter.setStopsPin('STOP-A', true)).toBe(true)
    expect(map.featureStates.get('STOP-A')).toMatchObject({
      selected: true,
      hasSelectedColor: false,
      lowZoomVisible: true,
    })
    const pin = fakeState.addedMarkers.at(-1)
    expect(pin?.options.color).toBe('#64748b')
    expect(pin?.coordinate).toEqual([103.77, 1.3])
    expect(pin?.element.getAttribute('aria-hidden')).toBe('true')
    expect(pin?.element.style.pointerEvents).toBe('none')
    expect(adapter.setStopsPin('missing', true)).toBe(false)
    expect(adapter.setStopsPin('STOP-A', false)).toBe(true)
    expect(pin?.remove).toHaveBeenCalledOnce()
    expect(map.map.on).not.toHaveBeenCalledWith('zoom', expect.any(Function))

    adapter.dispose()
  })

  it('keeps selected, Journey and focused stop labels in the higher label layer', () => {
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, stops)
    const activeFilter = () => map.layers.get(BUS_STOP_ACTIVE_LABEL_LAYER_ID)?.filter
    const inactiveFilter = () => map.layers.get(BUS_STOP_INACTIVE_LABEL_LAYER_ID)?.filter

    expect(inactiveFilter()).toBeNull()
    expect(JSON.stringify(activeFilter())).toBe(JSON.stringify(['in', ['get', 'stopId'], ['literal', []]]))

    adapter.setSelection(['STOP-A'], '#e3cf0e')
    expect(activeFilter()).toEqual(['in', ['get', 'stopId'], ['literal', ['STOP-A']]])
    expect(inactiveFilter()).toEqual(['!', ['in', ['get', 'stopId'], ['literal', ['STOP-A']]]])

    // Focusing another stop keeps the selected label in the higher layer too.
    expect(adapter.openStopPopup('STOP-B')).toBe(true)
    expect(activeFilter()).toEqual(['in', ['get', 'stopId'], ['literal', ['STOP-A', 'STOP-B']]])
    const filtersBefore = map.filterCalls.length
    adapter.setSelection(['STOP-A'], '#e3cf0e')
    expect(map.filterCalls).toHaveLength(filtersBefore)

    adapter.setSelection(null)
    adapter.setJourneyStops(new Map([['STOP-B', [{
      routeId: 'A1',
      routeName: 'A1',
      color: '#123456',
    }]]]))
    expect(activeFilter()).toEqual(['in', ['get', 'stopId'], ['literal', ['STOP-B']]])
    adapter.dispose()
  })

  it('creates one popup on click, toggles it, switches stops and never opens for disabled journey stops', () => {
    const map = createFakeMap()
    const onStopSelected = vi.fn(() => false)
    const adapter = createShuttleStopMarkers(map.map, stops, undefined, onStopSelected)

    expect(fakeState.popups).toHaveLength(0)
    clickStop(map, 'STOP-A')
    expect(onStopSelected).toHaveBeenCalledTimes(1)
    expect(onStopSelected).toHaveBeenCalledWith('STOP-A')
    expect(fakeState.popups).toHaveLength(1)
    const popup = fakeState.popups[0]
    expect(popup.options.closeOnClick).toBe(false)
    expect(popup.isOpen()).toBe(true)
    expect(popup.lngLat).toEqual([103.77, 1.3])
    expect(popup.content?.querySelector('.map-popup-title')?.textContent).toBe('Library')
    expect(map.featureStates.get('STOP-A')).toMatchObject({ lowZoomVisible: true })

    clickStop(map, 'STOP-A')
    expect(onStopSelected).toHaveBeenCalledTimes(2)
    expect(popup.isOpen()).toBe(false)
    expect(map.featureStates.get('STOP-A')).toMatchObject({ lowZoomVisible: false })

    clickStop(map, 'STOP-B')
    expect(onStopSelected).toHaveBeenCalledTimes(3)
    expect(fakeState.popups).toHaveLength(1)
    expect(popup.isOpen()).toBe(true)
    expect(popup.lngLat).toEqual([103.78, 1.31])
    expect(popup.content?.querySelector('.map-popup-title')?.textContent).toBe('UHall')

    expect(adapter.openStopPopup('STOP-A')).toBe(true)
    expect(fakeState.popups).toHaveLength(1)
    expect(popup.isOpen()).toBe(true)
    expect(popup.lngLat).toEqual([103.77, 1.3])
    expect(map.featureStates.get('STOP-A')).toMatchObject({ disabled: false, dimmed: false })
    expect(map.featureStates.get('STOP-B')).toMatchObject({ lowZoomVisible: false })

    expect(adapter.dismissPopup()).toBe(true)
    expect(adapter.dismissPopup()).toBe(false)

    adapter.setJourneyStops(new Map([['STOP-A', [{
      routeId: 'A1',
      routeName: 'A1',
      color: '#123456',
    }]]]))
    map.setZoom(BUS_STOP_MIN_ZOOM - 1)
    expect(map.featureStates.get('STOP-B')).toMatchObject({ disabled: true })
    clickStop(map, 'STOP-B')
    expect(popup.isOpen()).toBe(false)
    expect(onStopSelected).toHaveBeenCalledTimes(3)
    expect(adapter.openStopPopup('STOP-B')).toBe(true)
    expect(popup.isOpen()).toBe(true)
    expect(map.featureStates.get('STOP-B')).toMatchObject({ disabled: false, dimmed: false })

    adapter.setJourneyStops(null)
    expect(adapter.openStopPopup('missing')).toBe(false)
    adapter.dispose()
  })

  it('closes the open popup when a click hits no stop', () => {
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, stops)

    clickStop(map, 'STOP-A')
    const popup = fakeState.popups[0]
    expect(popup.isOpen()).toBe(true)

    map.setRenderedFeatures([])
    map.fire('click', { point: { x: 10, y: 10 }, originalEvent: { target: null } })
    expect(popup.isOpen()).toBe(false)

    // A stop made transparent below the zoom threshold is not a stop click either.
    adapter.openStopPopup('STOP-B')
    map.setZoom(BUS_STOP_MIN_ZOOM - 1)
    clickStop(map, 'STOP-A')
    expect(popup.isOpen()).toBe(false)
    adapter.dispose()
  })

  it('leaves a stop selection to the owning panel instead of opening a popup', () => {
    const map = createFakeMap()
    const onStopSelected = vi.fn(() => true)
    const adapter = createShuttleStopMarkers(map.map, stops, undefined, onStopSelected)

    clickStop(map, 'STOP-A')

    expect(onStopSelected).toHaveBeenCalledWith('STOP-A')
    expect(fakeState.popups).toHaveLength(0)
    adapter.dispose()
  })

  it('ignores stops hidden below the visibility threshold and removes owned layers on dispose', () => {
    const map = createFakeMap()
    map.setZoom(BUS_STOP_MIN_ZOOM - 1)
    const adapter = createShuttleStopMarkers(map.map, stops)

    clickStop(map, 'STOP-A')
    expect(fakeState.popups).toHaveLength(0)
    expect(adapter.openStopPopup('STOP-A')).toBe(true)
    expect(fakeState.popups).toHaveLength(1)
    expect(adapter.dismissPopup()).toBe(true)

    const onClicks = map.handlers.get('click')?.size ?? 0
    adapter.dispose()
    adapter.dispose()
    expect(map.handlers.get('click')?.size).toBe(onClicks - 1)
    expect(map.removedLayers).toEqual([
      BUS_STOP_OBSTACLE_LAYER_ID,
      BUS_STOP_ACTIVE_LABEL_LAYER_ID,
      BUS_STOP_INACTIVE_LABEL_LAYER_ID,
      BUS_STOP_CIRCLE_LAYER_ID,
      BUS_STOP_HALO_LAYER_ID,
      BUS_STOP_SHADOW_LAYER_ID,
    ])
    expect(map.images.has(BUS_STOP_OBSTACLE_IMAGE_ID)).toBe(false)
    expect(map.images.has(STOP_LABEL_SIGN_IMAGE_ID)).toBe(false)
    expect(map.removedSources).toEqual([BUS_STOP_SOURCE_ID])
    expect(fakeState.popups[0].remove).toHaveBeenCalledOnce()
  })

  it('gives every stop a light centre and keeps Journey stops free of the selected outline', () => {
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, stops)
    const paintOf = (id: string) => (map.layers.get(id) as { paint: Record<string, unknown> }).paint
    const journey = ['boolean', ['feature-state', 'journey'], false]
    const selected = ['boolean', ['feature-state', 'selected'], false]
    const nearby = ['boolean', ['feature-state', 'nearby'], false]

    expect(paintOf(BUS_STOP_CIRCLE_LAYER_ID)['circle-color'])
      .toEqual(['case', ['any', journey, selected], '#f1f5f9', '#ffffff'])
    expect(paintOf(BUS_STOP_HALO_LAYER_ID)['circle-radius']).toEqual(['case', selected, 8, nearby, 10, 0])
    expect(paintOf(BUS_STOP_HALO_LAYER_ID)['circle-color'])
      .toEqual(['case', selected, '#ffffff', nearby, '#1d4ed8', 'rgba(0, 0, 0, 0)'])
    adapter.dispose()
  })

  it('recolours the stop layers after a document theme change', () => {
    const map = createFakeMap()
    const adapter = createShuttleStopMarkers(map.map, stops)
    map.paintCalls.length = 0
    document.documentElement.dataset.theme = 'dark'

    adapter.refreshTheme()

    expect(map.paintCalls).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: BUS_STOP_ACTIVE_LABEL_LAYER_ID,
        name: 'text-color',
        value: expect.anything(),
      }),
      expect.objectContaining({
        id: BUS_STOP_INACTIVE_LABEL_LAYER_ID,
        name: 'text-color',
        value: expect.anything(),
      }),
      expect.objectContaining({
        id: BUS_STOP_HALO_LAYER_ID,
        name: 'circle-color',
        value: expect.anything(),
      }),
      expect.objectContaining({
        id: BUS_STOP_CIRCLE_LAYER_ID,
        name: 'circle-stroke-color',
        value: expect.anything(),
      }),
    ]))
    const labelPaint = createBusStopLabelPaint()
    const circlePaint = createBusStopCirclePaint()
    expect(JSON.stringify(labelPaint['icon-color'])).toContain('#e2e8f0')
    expect(JSON.stringify(circlePaint['circle-stroke-color'])).toContain('#60a5fa')
    adapter.dispose()
  })

  it('does not remove a source or layers it does not own', () => {
    const map = createFakeMap()
    map.sources.set(BUS_STOP_SOURCE_ID, { type: 'geojson' })
    map.layers.set(BUS_STOP_SHADOW_LAYER_ID, { id: BUS_STOP_SHADOW_LAYER_ID })
    map.layers.set(BUS_STOP_HALO_LAYER_ID, { id: BUS_STOP_HALO_LAYER_ID })
    map.layers.set(BUS_STOP_CIRCLE_LAYER_ID, { id: BUS_STOP_CIRCLE_LAYER_ID })
    map.layers.set(BUS_STOP_INACTIVE_LABEL_LAYER_ID, { id: BUS_STOP_INACTIVE_LABEL_LAYER_ID })
    map.layers.set(BUS_STOP_ACTIVE_LABEL_LAYER_ID, { id: BUS_STOP_ACTIVE_LABEL_LAYER_ID })
    map.layers.set(BUS_STOP_OBSTACLE_LAYER_ID, { id: BUS_STOP_OBSTACLE_LAYER_ID })
    map.images.set(BUS_STOP_OBSTACLE_IMAGE_ID, { width: 14, height: 14 })
    const adapter = createShuttleStopMarkers(map.map, stops)

    adapter.dispose()

    expect(map.removedLayers).toEqual([])
    expect(map.images.has(BUS_STOP_OBSTACLE_IMAGE_ID)).toBe(true)
    expect(map.removedSources).toEqual([])
  })
})

describe('bus-stop helpers', () => {
  it('creates point features and skips invalid coordinates', () => {
    expect(createBusStopGeoJson(stops)).toEqual({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'STOP-A',
          properties: { stopId: 'STOP-A', shortName: 'Library', longName: 'Central Library' },
          geometry: { type: 'Point', coordinates: [103.77, 1.3] },
        },
        {
          type: 'Feature',
          id: 'STOP-B',
          properties: { stopId: 'STOP-B', shortName: 'UHall', longName: 'University Hall' },
          geometry: { type: 'Point', coordinates: [103.78, 1.31] },
        },
      ],
    })
  })

  it('shows stops at the normal threshold or when route/stop content is focused', () => {
    expect(isBusStopVisible(BUS_STOP_MIN_ZOOM - 0.1, false, false)).toBe(false)
    expect(isBusStopVisible(BUS_STOP_MIN_ZOOM, false, false)).toBe(true)
    expect(isBusStopVisible(BUS_STOP_MIN_ZOOM - 0.1, true, false)).toBe(true)
    expect(isBusStopVisible(BUS_STOP_MIN_ZOOM - 0.1, false, true)).toBe(true)
  })

  it('keeps the inactive stop opacity for dimmed labels and stops', () => {
    expect(BUS_STOP_INACTIVE_OPACITY).toBe(0.2)
  })

  it('splits active label stops from the rest and clears the rest filter when none are active', () => {
    expect(getBusStopLabelFilters(new Set())).toEqual({
      active: ['in', ['get', 'stopId'], ['literal', []]],
      inactive: null,
    })
    const active = ['in', ['get', 'stopId'], ['literal', ['STOP-A']]]
    expect(getBusStopLabelFilters(new Set(['STOP-A']))).toEqual({
      active,
      inactive: ['!', active],
    })
  })

  it('accepts a stop click only for a rendered, enabled and visible stop', () => {
    const map = createFakeMap()
    map.setZoom(BUS_STOP_MIN_ZOOM)
    const feature = { properties: { stopId: 'STOP-A' } }

    expect(isStopFeatureClickable(map.map, feature)).toBe(false)

    map.featureStates.set('STOP-A', { disabled: true, lowZoomVisible: true })
    expect(isStopFeatureClickable(map.map, feature)).toBe(false)

    map.featureStates.set('STOP-A', { disabled: false, lowZoomVisible: false })
    expect(isStopFeatureClickable(map.map, feature)).toBe(true)

    map.setZoom(BUS_STOP_MIN_ZOOM - 1)
    expect(isStopFeatureClickable(map.map, feature)).toBe(false)

    map.featureStates.set('STOP-A', { disabled: false, lowZoomVisible: true })
    expect(isStopFeatureClickable(map.map, feature)).toBe(true)
  })
})

describe('bus-stop popup content', () => {
  it('renders route chips, a destination action and disposes listeners', () => {
    const onSetEndpoint = vi.fn()
    const stop = { ...stops[0], services: ['A1', 'PUB:95'] }
    const content = createBusStopPopupContent(stop, onSetEndpoint, new Map([['A1', '#123456']]))
    const header = content.element.querySelector('.bus-stop-popup-header')
    const chips = [...content.element.querySelectorAll('.route-chip')]
    const button = content.element.querySelector<HTMLButtonElement>('.bus-stop-popup-navigation-action')

    expect(header?.querySelector('.map-popup-title')?.textContent).toBe('Library')
    expect(chips).toHaveLength(2)
    expect(chips[0]?.getAttribute('data-route-id')).toBe('A1')
    expect(chips[0]?.getAttribute('style')).toContain('--route-color: #123456')
    expect(chips[1]?.getAttribute('aria-label')).toBe('Public service 95')
    expect(button?.getAttribute('aria-label')).toBe('Set destination')
    button?.click()
    expect(onSetEndpoint).toHaveBeenCalledWith('destination', { kind: 'stop', id: 'STOP-A' })
    content.dispose()
    button?.click()
    expect(onSetEndpoint).toHaveBeenCalledOnce()
  })
})

describe('createPopupCoordinator', () => {
  function createFakePopup() {
    const listeners: Record<'open' | 'close', Array<() => void>> = { open: [], close: [] }
    const popup = {
      on: vi.fn((event: 'open' | 'close', listener: () => void) => {
        listeners[event].push(listener)
        return popup
      }),
      off: vi.fn(() => popup),
      remove: vi.fn(() => {
        listeners.close.forEach((listener) => listener())
      }),
      emit: (event: 'open' | 'close') => {
        listeners[event].forEach((listener) => listener())
      },
    }
    return popup
  }

  it('closes the previously opened bus-stop popup', () => {
    const first = createFakePopup()
    const second = createFakePopup()
    const coordinator = createPopupCoordinator()
    coordinator.register(first as unknown as Popup)
    coordinator.register(second as unknown as Popup)

    first.emit('open')
    second.emit('open')

    expect(first.remove).toHaveBeenCalledOnce()
    expect(second.remove).not.toHaveBeenCalled()
  })

  it('does not remove an already closed popup or an unregistered venue popup', () => {
    const stop = createFakePopup()
    const venue = createFakePopup()
    const coordinator = createPopupCoordinator()
    coordinator.register(stop as unknown as Popup)

    stop.emit('open')
    stop.emit('close')
    venue.emit('open')
    const anotherStop = createFakePopup()
    coordinator.register(anotherStop as unknown as Popup)
    anotherStop.emit('open')

    expect(stop.remove).not.toHaveBeenCalled()
    expect(venue.remove).not.toHaveBeenCalled()
  })

  it('unregisters popup listeners and disposes active coordination', () => {
    const popup = createFakePopup()
    const coordinator = createPopupCoordinator()
    const unregister = coordinator.register(popup as unknown as Popup)

    unregister()
    popup.emit('open')
    expect(popup.remove).not.toHaveBeenCalled()

    coordinator.register(popup as unknown as Popup)
    popup.emit('open')
    coordinator.dispose()
    popup.emit('open')

    expect(popup.off).toHaveBeenCalled()
    expect(popup.remove).toHaveBeenCalledOnce()
  })
})
