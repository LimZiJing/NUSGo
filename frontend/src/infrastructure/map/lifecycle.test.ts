// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { waitForMapStyleLoaded } from './lifecycle'
import { createMapLifecycle } from './lifecycle'
import { MAP_REGION_DESCRIPTION_ID, MAP_REGION_LABEL } from './map-region'
import {
  TRANSIT_ROUTE_CASING_LAYER_ID,
  TRANSIT_ROUTE_DIRECTION_LAYER_ID,
  TRANSIT_ROUTE_LAYER_ID,
} from './transit'
import {
  BUS_STOP_ACTIVE_LABEL_LAYER_ID,
  BUS_STOP_CIRCLE_LAYER_ID,
  BUS_STOP_MIN_ZOOM,
} from './shuttle-stops'

const fakeMapState = vi.hoisted(() => ({ maps: [] as unknown[] }))

vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({
  default: 'worker.js',
}))

vi.mock('maplibre-gl', () => ({
  Map: class FakeMap {
    readonly options: Record<string, unknown>
    readonly handlers = new globalThis.Map<string, Set<(event: unknown) => void>>()
    readonly layers = new Set<string>()
    readonly renderedFeatures: unknown[] = []
    readonly featureStates = new globalThis.Map<string, Record<string, unknown>>()
    zoom = 15
    readonly addedControls: unknown[] = []
    readonly removedControls: unknown[] = []
    readonly containerSize = { clientWidth: 390, clientHeight: 844 }
    readonly canvasAttributes = new globalThis.Map<string, string>()
    readonly canvasFocus = vi.fn()
    readonly getCanvas = vi.fn(() => ({
      setAttribute: (name: string, value: string) => {
        this.canvasAttributes.set(name, value)
      },
      focus: this.canvasFocus,
    }))
    readonly on = vi.fn((event: string, handler: (event: unknown) => void) => {
      const handlers = this.handlers.get(event) ?? new Set()
      handlers.add(handler)
      this.handlers.set(event, handlers)
      return this
    })
    readonly off = vi.fn((event: string, handler: (event: unknown) => void) => {
      this.handlers.get(event)?.delete(handler)
      return this
    })
    readonly once = vi.fn((event: string, handler: (event: unknown) => void) => this.on(event, handler))
    readonly addControl = vi.fn((control: unknown) => {
      this.addedControls.push(control)
      return this
    })
    readonly removeControl = vi.fn((control: unknown) => {
      this.removedControls.push(control)
      return this
    })
    readonly getLayer = vi.fn((id: string) => this.layers.has(id) ? {} : undefined)
    readonly getZoom = vi.fn(() => this.zoom)
    readonly getFeatureState = vi.fn((target: { id?: string | number }) => (
      this.featureStates.get(String(target.id))
    ))
    readonly queryRenderedFeatures = vi.fn(() => this.renderedFeatures)
    readonly getContainer = vi.fn(() => this.containerSize)
    readonly getCenter = vi.fn(() => ({ lng: 103, lat: 1 }))
    readonly unproject = vi.fn(([x, y]: [number, number]) => ({ lng: x, lat: y }))
    readonly project = vi.fn((point: { lng: number; lat: number }) => ({ x: point.lng, y: point.lat }))
    readonly setPadding = vi.fn()
    readonly zoomIn = vi.fn()
    readonly zoomOut = vi.fn()
    readonly doubleClickZoom = { enable: vi.fn(), disable: vi.fn() }
    readonly panBy = vi.fn()
    readonly scrollZoom = { enable: vi.fn(), disable: vi.fn() }
    readonly touchZoomRotate = { enable: vi.fn(), disable: vi.fn() }
    readonly remove = vi.fn()

    constructor(options: Record<string, unknown>) {
      this.options = options
      fakeMapState.maps.push(this)
    }

    isStyleLoaded() {
      return true
    }

    emit(event: string, payload: unknown) {
      this.handlers.get(event)?.forEach((handler) => handler(payload))
    }
  },
  NavigationControl: class {},
  setWorkerUrl: vi.fn(),
}))

type FakeMap = {
  readonly options: Record<string, unknown>
  readonly handlers: Map<string, Set<(event: unknown) => void>>
  readonly layers: Set<string>
  readonly renderedFeatures: unknown[]
  readonly featureStates: Map<string, Record<string, unknown>>
  zoom: number
  readonly addedControls: unknown[]
  readonly removedControls: unknown[]
  readonly containerSize: { clientWidth: number; clientHeight: number }
  readonly canvasAttributes: Map<string, string>
  readonly canvasFocus: ReturnType<typeof vi.fn>
  readonly getCanvas: ReturnType<typeof vi.fn>
  readonly on: ReturnType<typeof vi.fn>
  readonly off: ReturnType<typeof vi.fn>
  readonly addControl: ReturnType<typeof vi.fn>
  readonly removeControl: ReturnType<typeof vi.fn>
  readonly queryRenderedFeatures: ReturnType<typeof vi.fn>
  readonly getContainer: ReturnType<typeof vi.fn>
  readonly unproject: ReturnType<typeof vi.fn>
  readonly setPadding: ReturnType<typeof vi.fn>
  readonly zoomIn: ReturnType<typeof vi.fn>
  readonly zoomOut: ReturnType<typeof vi.fn>
  readonly doubleClickZoom: { enable: ReturnType<typeof vi.fn>; disable: ReturnType<typeof vi.fn> }
  readonly panBy: ReturnType<typeof vi.fn>
  readonly scrollZoom: { enable: ReturnType<typeof vi.fn>; disable: ReturnType<typeof vi.fn> }
  readonly touchZoomRotate: { enable: ReturnType<typeof vi.fn>; disable: ReturnType<typeof vi.fn> }
  readonly remove: ReturnType<typeof vi.fn>
  emit(event: string, payload: unknown): void
}

function domTarget(selector: string | null): Element {
  const element = document.createElement('div')
  if (selector) element.className = selector.slice(1)
  return element
}

beforeEach(() => {
  fakeMapState.maps.length = 0
})

describe('map lifecycle visible-centre zoom', () => {
  const createLifecycle = () => {
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement,
      onMapError: vi.fn(),
      onEmptyMapClick: vi.fn(),
    })
    return { lifecycle, map: fakeMapState.maps.at(-1) as FakeMap }
  }

  it('pads the map by the viewport insets and zooms about the centre while enabled', () => {
    const { lifecycle, map } = createLifecycle()
    const insets = { top: 76, right: 0, bottom: 400, left: 0 }
    lifecycle.setViewportInsets(insets)

    lifecycle.setVisibleCenterZoom(true)

    expect(map.setPadding).toHaveBeenLastCalledWith(insets)
    expect(map.scrollZoom.enable).toHaveBeenLastCalledWith({ around: 'center' })
    expect(map.touchZoomRotate.enable).toHaveBeenLastCalledWith({ around: 'center' })
    expect(map.scrollZoom.disable).toHaveBeenCalledBefore(map.scrollZoom.enable)
    expect(map.panBy).toHaveBeenCalledWith([0, 0], { animate: false })
    lifecycle.dispose()
  })

  it('keeps zoom anchored at the current crosshair through consecutive detent changes', () => {
    const { lifecycle, map } = createLifecycle()
    const initialInsets = { top: 0, right: 0, bottom: 100, left: 0 }
    const partialInsets = { top: 0, right: 0, bottom: 200, left: 0 }
    const fullInsets = { top: 0, right: 0, bottom: 300, left: 0 }
    const cameraCenter = { lng: 103.78, lat: 1.29 }
    let cameraZoom = 15
    let cameraPadding = { top: 0, right: 0, bottom: 0, left: 0 }
    const getPaddingCenter = (padding: typeof cameraPadding): [number, number] => [
      (map.containerSize.clientWidth + padding.left - padding.right) / 2,
      (map.containerSize.clientHeight + padding.top - padding.bottom) / 2,
    ]
    map.setPadding.mockImplementation((padding) => {
      cameraPadding = padding
      map.emit('moveend', undefined)
    })
    const unprojectAt = ([x, y]: [number, number]) => {
      const [centerX, centerY] = getPaddingCenter(cameraPadding)
      const scale = 2 ** (cameraZoom - 15)
      return {
        lng: cameraCenter.lng + (x - centerX) / scale,
        lat: cameraCenter.lat + (centerY - y) / scale,
      }
    }
    map.unproject.mockImplementation(unprojectAt)
    map.zoomIn.mockImplementation(() => { cameraZoom += 1 })

    lifecycle.setViewportInsets(initialInsets)
    expect(map.setPadding).not.toHaveBeenCalled()

    lifecycle.setVisibleCenterZoom(true)
    const pointBeforeDetents = unprojectAt(getPaddingCenter(cameraPadding))
    const panCallsAfterEnabling = map.panBy.mock.calls.length
    lifecycle.setViewportInsets(partialInsets)
    lifecycle.setViewportInsets(fullInsets)
    const pointBeforeZoom = unprojectAt(getPaddingCenter(cameraPadding))
    const preventDefault = vi.fn()
    map.emit('dblclick', { preventDefault, originalEvent: { shiftKey: false } })
    const pointAfterZoom = unprojectAt(getPaddingCenter(cameraPadding))

    expect(map.setPadding).toHaveBeenLastCalledWith(fullInsets)
    expect(map.panBy).toHaveBeenCalledTimes(panCallsAfterEnabling)
    expect(map.scrollZoom.enable).toHaveBeenLastCalledWith({ around: 'center' })
    expect(map.touchZoomRotate.enable).toHaveBeenLastCalledWith({ around: 'center' })
    expect(pointBeforeZoom).toEqual(pointBeforeDetents)
    expect(pointAfterZoom).toEqual(pointBeforeDetents)
    lifecycle.dispose()
  })

  it('does not re-apply padding that is already set, so a running flight is not cancelled', () => {
    const { lifecycle, map } = createLifecycle()
    const insets = { top: 0, right: 0, bottom: 0, left: 372 }
    lifecycle.setVisibleCenterZoom(true)
    lifecycle.setViewportInsets(insets)
    map.setPadding.mockClear()
    map.panBy.mockClear()

    lifecycle.setViewportInsets({ ...insets })

    expect(map.setPadding).not.toHaveBeenCalled()
    expect(map.panBy).not.toHaveBeenCalled()
    lifecycle.dispose()
  })

  it('clears the latest detent padding and restores pointer-anchored zoom when disabled', () => {
    const { lifecycle, map } = createLifecycle()
    lifecycle.setViewportInsets({ top: 0, right: 0, bottom: 100, left: 0 })
    lifecycle.setVisibleCenterZoom(true)
    lifecycle.setViewportInsets({ top: 0, right: 0, bottom: 200, left: 0 })
    lifecycle.setViewportInsets({ top: 0, right: 0, bottom: 300, left: 0 })

    lifecycle.setVisibleCenterZoom(false)

    expect(map.setPadding).toHaveBeenLastCalledWith({ top: 0, right: 0, bottom: 0, left: 0 })
    expect(map.scrollZoom.enable).toHaveBeenLastCalledWith(undefined)
    expect(map.touchZoomRotate.enable).toHaveBeenLastCalledWith(undefined)
    lifecycle.dispose()
  })

  it('reports the current crosshair centre after the matching padding update', () => {
    const onMapCenterChange = vi.fn()
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement,
      onMapError: vi.fn(),
      onEmptyMapClick: vi.fn(),
      onMapCenterChange,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    map.setPadding.mockImplementation(() => map.emit('moveend', undefined))

    lifecycle.setViewportInsets({ top: 0, right: 0, bottom: 100, left: 0 })
    lifecycle.setVisibleCenterZoom(true)
    onMapCenterChange.mockClear()

    lifecycle.setViewportInsets({ top: 0, right: 0, bottom: 300, left: 0 })

    expect(map.setPadding).toHaveBeenLastCalledWith({ top: 0, right: 0, bottom: 300, left: 0 })
    expect(onMapCenterChange).toHaveBeenCalledOnce()
    expect(onMapCenterChange).toHaveBeenLastCalledWith([195, 272])
    lifecycle.dispose()
  })

  it('uses measured presentation padding during sheet motion and publishes only the settled centre', () => {
    const onMapCenterChange = vi.fn()
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement,
      onMapError: vi.fn(),
      onEmptyMapClick: vi.fn(),
      onMapCenterChange,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    map.setPadding.mockImplementation(() => map.emit('moveend', undefined))
    const target = { top: 0, right: 0, bottom: 500, left: 0 }

    lifecycle.setViewportInsets(target)
    lifecycle.setVisibleCenterZoom(true)
    onMapCenterChange.mockClear()
    lifecycle.setPresentationBottomInset(320)
    lifecycle.setPresentationBottomInset(410)
    lifecycle.setViewportInsets(target)

    expect(map.setPadding).toHaveBeenLastCalledWith({ ...target, bottom: 410 })
    expect(onMapCenterChange).not.toHaveBeenCalled()

    lifecycle.setPresentationBottomInset(null)

    expect(map.setPadding).toHaveBeenLastCalledWith(target)
    expect(onMapCenterChange).toHaveBeenCalledOnce()
    expect(onMapCenterChange).toHaveBeenLastCalledWith([195, 172])
    lifecycle.dispose()
  })

  it('clamps full-sheet padding to a valid map viewport', () => {
    const { lifecycle, map } = createLifecycle()
    lifecycle.setVisibleCenterZoom(true)
    lifecycle.setViewportInsets({ top: 20, right: 500, bottom: 900, left: 500 })

    expect(map.setPadding).toHaveBeenLastCalledWith({ top: 20, right: 0, bottom: 823, left: 389 })
    lifecycle.dispose()
  })

  describe('double-click and double-tap zoom', () => {
    const touch = (x: number, y: number) => ({ clientX: x, clientY: y })
    const tap = (map: FakeMap, x = 100, y = 200) => {
      map.emit('touchstart', { originalEvent: { touches: [touch(x, y)], changedTouches: [touch(x, y)] } })
      map.emit('touchend', { originalEvent: { touches: [], changedTouches: [touch(x, y)] } })
    }

    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-10-24T08:00:00Z'))
    })
    afterEach(() => vi.useRealTimers())

    it('replaces pointer-anchored double-click zoom with centre zoom while enabled', () => {
      const { lifecycle, map } = createLifecycle()
      lifecycle.setViewportInsets({ top: 0, right: 0, bottom: 100, left: 0 })
      lifecycle.setVisibleCenterZoom(true)
      const fullInsets = { top: 0, right: 0, bottom: 300, left: 0 }
      lifecycle.setViewportInsets(fullInsets)

      expect(map.doubleClickZoom.disable).toHaveBeenCalled()
      const preventDefault = vi.fn()
      map.emit('dblclick', { preventDefault, originalEvent: { shiftKey: false } })
      expect(preventDefault).toHaveBeenCalled()
      expect(map.setPadding).toHaveBeenLastCalledWith(fullInsets)
      expect(map.zoomIn).toHaveBeenCalledWith({ duration: 300 })

      vi.advanceTimersByTime(1000)
      map.emit('dblclick', { preventDefault, originalEvent: { shiftKey: true } })
      expect(map.zoomOut).toHaveBeenCalledWith({ duration: 300 })
      lifecycle.dispose()
    })

    it('zooms in once on a double-tap, even if dblclick follows', () => {
      const { lifecycle, map } = createLifecycle()
      lifecycle.setVisibleCenterZoom(true)

      tap(map)
      vi.advanceTimersByTime(150)
      tap(map)
      map.emit('dblclick', { preventDefault: vi.fn(), originalEvent: { shiftKey: false } })

      expect(map.zoomIn).toHaveBeenCalledTimes(1)
      lifecycle.dispose()
    })

    it('ignores slow taps, taps far apart, and dragged touches', () => {
      const { lifecycle, map } = createLifecycle()
      lifecycle.setVisibleCenterZoom(true)

      tap(map)
      vi.advanceTimersByTime(600)
      tap(map)
      vi.advanceTimersByTime(100)
      tap(map, 300, 500)
      map.emit('touchstart', { originalEvent: { touches: [touch(0, 0)], changedTouches: [touch(0, 0)] } })
      map.emit('touchend', { originalEvent: { touches: [], changedTouches: [touch(80, 0)] } })
      tap(map, 80, 0)

      expect(map.zoomIn).not.toHaveBeenCalled()
      lifecycle.dispose()
    })

    it('restores MapLibre double-click zoom and stops handling taps when disabled', () => {
      const { lifecycle, map } = createLifecycle()
      lifecycle.setVisibleCenterZoom(true)
      lifecycle.setVisibleCenterZoom(false)

      expect(map.doubleClickZoom.enable).toHaveBeenCalled()
      tap(map)
      vi.advanceTimersByTime(100)
      tap(map)
      expect(map.zoomIn).not.toHaveBeenCalled()
      lifecycle.dispose()
    })
  })

  it('does nothing when the mode is unchanged', () => {
    const { lifecycle, map } = createLifecycle()

    lifecycle.setVisibleCenterZoom(false)

    expect(map.setPadding).not.toHaveBeenCalled()
    lifecycle.dispose()
  })
})

describe('map lifecycle style readiness', () => {
  it('labels the focusable map canvas as the campus map region with the panel description', () => {
    const { lifecycle, map } = (() => {
      const lifecycle = createMapLifecycle({
        container: {} as HTMLElement,
        onMapError: vi.fn(),
        onEmptyMapClick: vi.fn(),
      })
      return { lifecycle, map: fakeMapState.maps.at(-1) as FakeMap }
    })()

    expect(map.getCanvas).toHaveBeenCalledOnce()
    expect(map.canvasAttributes.get('role')).toBe('region')
    expect(map.canvasAttributes.get('aria-label')).toBe(MAP_REGION_LABEL)
    expect(map.canvasAttributes.get('aria-describedby')).toBe(MAP_REGION_DESCRIPTION_ID)
    lifecycle.dispose()
  })

  it('closes an open map popup on Escape inside the map region and returns focus to the canvas', () => {
    const listeners = new Map<string, (event: unknown) => void>()
    const closeButton = { click: vi.fn() }
    const container = {
      addEventListener: vi.fn((type: string, handler: (event: unknown) => void) => {
        if (type === 'keydown') listeners.set(type, handler)
      }),
      removeEventListener: vi.fn((type: string) => { listeners.delete(type) }),
      querySelector: vi.fn((selector: string) => (
        selector.includes('.maplibregl-popup-close-button') ? closeButton : null
      )),
    } as unknown as HTMLElement
    const lifecycle = createMapLifecycle({
      container,
      onMapError: vi.fn(),
      onEmptyMapClick: vi.fn(),
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    const keyDown = listeners.get('keydown')
    expect(keyDown).toBeDefined()

    const popupTarget = { closest: (selector: string) => selector === '.maplibregl-popup' ? {} : null }
    const escapeEvent = {
      key: 'Escape',
      defaultPrevented: false,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      target: popupTarget,
    }
    keyDown?.(escapeEvent)
    expect(escapeEvent.preventDefault).toHaveBeenCalledOnce()
    expect(escapeEvent.stopPropagation).toHaveBeenCalledOnce()
    expect(closeButton.click).toHaveBeenCalledOnce()
    expect(map.canvasFocus).toHaveBeenCalledOnce()

    closeButton.click.mockClear()
    map.canvasFocus.mockClear()
    keyDown?.({
      key: 'Escape',
      defaultPrevented: false,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      target: { closest: () => null },
    })
    expect(closeButton.click).toHaveBeenCalledOnce()
    expect(map.canvasFocus).not.toHaveBeenCalled()

    lifecycle.dispose()
    expect(listeners.has('keydown')).toBe(false)
  })

  it('shows map attribution at startup and dismisses it after five seconds', () => {
    vi.useFakeTimers()
    let lifecycle: ReturnType<typeof createMapLifecycle> | null = null

    try {
      lifecycle = createMapLifecycle({
        container: {} as HTMLElement,
        onMapError: vi.fn(),
        onEmptyMapClick: vi.fn(),
      })
      const map = fakeMapState.maps.at(-1) as FakeMap
      const attributionControl = map.addedControls[0] as {
        onAdd(): HTMLElement
      }
      const container = attributionControl.onAdd()
      const remove = vi.spyOn(container, 'remove')
      expect(map.addedControls).toHaveLength(1)

      expect(map.options).toEqual(expect.objectContaining({ attributionControl: false }))
      expect(container.innerHTML).toContain('OpenStreetMap')
      vi.advanceTimersByTime(4999)
      expect(remove).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(remove).toHaveBeenCalledOnce()
    } finally {
      lifecycle?.dispose()
      vi.restoreAllMocks()
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })

  it('reports the centre of the visible map after movement, inset, and size changes', () => {
    const onMapCenterChange = vi.fn()
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement,
      onMapError: vi.fn(),
      onEmptyMapClick: vi.fn(),
      onMapCenterChange,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap

    expect(onMapCenterChange).toHaveBeenLastCalledWith([195, 422])
    lifecycle.setViewportInsets({ top: 0, right: 12, bottom: 400, left: 12 })
    expect(onMapCenterChange).toHaveBeenLastCalledWith([195, 222])
    map.emit('moveend', undefined)
    expect(onMapCenterChange).toHaveBeenCalledTimes(3)
    map.containerSize.clientHeight = 700
    map.emit('resize', undefined)
    expect(onMapCenterChange).toHaveBeenLastCalledWith([195, 150])

    lifecycle.dispose()
    map.emit('moveend', undefined)
    expect(onMapCenterChange).toHaveBeenCalledTimes(4)
  })

  it('rejects immediately for an already-aborted signal without registering listeners', async () => {
    const map = {
      isStyleLoaded: vi.fn(() => false),
      once: vi.fn(),
      off: vi.fn(),
    }
    const controller = new AbortController()
    controller.abort()
    const addEventListener = vi.spyOn(controller.signal, 'addEventListener')

    const pending = waitForMapStyleLoaded(map as never, controller.signal)

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(map.isStyleLoaded).not.toHaveBeenCalled()
    expect(map.once).not.toHaveBeenCalled()
    expect(map.off).not.toHaveBeenCalled()
    expect(addEventListener).not.toHaveBeenCalled()
  })

  it('removes load and abort listeners when a pending style load is aborted', async () => {
    let loadHandler: (() => void) | undefined
    const map = {
      isStyleLoaded: vi.fn(() => false),
      once: vi.fn((_event: string, handler: () => void) => {
        loadHandler = handler
        return map
      }),
      off: vi.fn(() => map),
    }
    const controller = new AbortController()
    const addEventListener = vi.spyOn(controller.signal, 'addEventListener')
    const removeEventListener = vi.spyOn(controller.signal, 'removeEventListener')
    const pending = waitForMapStyleLoaded(map as never, controller.signal)

    expect(addEventListener).toHaveBeenCalledWith('abort', expect.any(Function), { once: true })
    controller.abort()

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(map.off).toHaveBeenCalledWith('style.load', loadHandler)
    expect(removeEventListener).toHaveBeenCalledWith('abort', expect.any(Function))
  })

  it('resolves through a pending load event and removes load and abort listeners', async () => {
    let loadHandler: (() => void) | undefined
    const map = {
      isStyleLoaded: vi.fn(() => false),
      once: vi.fn((_event: string, handler: () => void) => {
        loadHandler = handler
        return map
      }),
      off: vi.fn(() => map),
    }
    const controller = new AbortController()
    const removeEventListener = vi.spyOn(controller.signal, 'removeEventListener')
    const pending = waitForMapStyleLoaded(map as never, controller.signal)

    expect(loadHandler).toBeDefined()
    loadHandler?.()

    await expect(pending).resolves.toBeUndefined()
    expect(map.off).toHaveBeenCalledWith('style.load', loadHandler)
    expect(removeEventListener).toHaveBeenCalledWith('abort', expect.any(Function))
  })

  it('reports errors, filters non-empty map clicks, and cleans up idempotently', async () => {
    const onMapError = vi.fn()
    const onEmptyMapClick = vi.fn()
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement,
      onMapError,
      onEmptyMapClick,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    map.layers.add(TRANSIT_ROUTE_CASING_LAYER_ID)
    map.layers.add(TRANSIT_ROUTE_LAYER_ID)
    map.layers.add(TRANSIT_ROUTE_DIRECTION_LAYER_ID)
    await lifecycle.ready

    const mapError = new Error('tile failed')
    map.emit('error', { error: mapError })
    expect(onMapError).toHaveBeenCalledWith(mapError)

    const click = (target: Element) => map.emit('click', {
      point: { x: 10, y: 20 },
      lngLat: { lng: 103.78, lat: 1.29 },
      originalEvent: { target },
    })
    click(domTarget('.maplibregl-marker'))
    click(domTarget('.maplibregl-popup'))
    click(domTarget('.maplibregl-control'))
    click(domTarget('.maplibregl-ctrl'))
    click(domTarget('.location-control'))
    expect(onEmptyMapClick).not.toHaveBeenCalled()

    map.renderedFeatures.push({ routeId: 'A1' })
    click(domTarget(null))
    expect(map.queryRenderedFeatures).toHaveBeenCalledOnce()
    expect(onEmptyMapClick).not.toHaveBeenCalled()

    map.renderedFeatures.length = 0
    click(domTarget(null))
    expect(onEmptyMapClick).toHaveBeenCalledOnce()
    expect(onEmptyMapClick).toHaveBeenCalledWith([103.78, 1.29])

    lifecycle.dispose()
    lifecycle.dispose()
    map.emit('error', { error: new Error('late error') })
    click(domTarget(null))

    expect(onMapError).toHaveBeenCalledOnce()
    expect(onEmptyMapClick).toHaveBeenCalledOnce()
    expect(map.removeControl).toHaveBeenCalledTimes(1)
    expect(map.remove).toHaveBeenCalledOnce()
    expect(map.off).toHaveBeenCalledWith('error', expect.any(Function))
    expect(map.off).toHaveBeenCalledWith('click', expect.any(Function))
    expect(map.handlers.get('error')?.size).toBe(0)
    expect(map.handlers.get('click')?.size).toBe(0)
    vi.unstubAllGlobals()
  })

  it('treats invisible and disabled stops as empty map clicks but not clickable stops', async () => {
    const onEmptyMapClick = vi.fn()
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement,
      onMapError: vi.fn(),
      onEmptyMapClick,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    map.layers.add(BUS_STOP_CIRCLE_LAYER_ID)
    map.layers.add(BUS_STOP_ACTIVE_LABEL_LAYER_ID)
    await lifecycle.ready
    map.renderedFeatures.push({ properties: { stopId: 'STOP-A' } })
    const clickAtStop = () => map.emit('click', {
      point: { x: 10, y: 20 },
      lngLat: { lng: 103.78, lat: 1.29 },
      originalEvent: { target: domTarget(null) },
    })

    // Below the zoom threshold the stop is only made transparent: the click is an empty map click.
    map.zoom = BUS_STOP_MIN_ZOOM - 1
    map.featureStates.set('STOP-A', { disabled: false, lowZoomVisible: false })
    clickAtStop()
    expect(onEmptyMapClick).toHaveBeenCalledOnce()

    // A low-zoom stop kept visible for selection or focus still owns its click.
    map.featureStates.set('STOP-A', { disabled: false, lowZoomVisible: true })
    clickAtStop()
    expect(onEmptyMapClick).toHaveBeenCalledOnce()

    // A Journey-disabled stop does not swallow clicks either.
    map.zoom = BUS_STOP_MIN_ZOOM
    map.featureStates.set('STOP-A', { disabled: true, lowZoomVisible: true })
    clickAtStop()
    expect(onEmptyMapClick).toHaveBeenCalledTimes(2)

    map.featureStates.set('STOP-A', { disabled: false, lowZoomVisible: false })
    clickAtStop()
    expect(onEmptyMapClick).toHaveBeenCalledTimes(2)
    lifecycle.dispose()
  })
})

describe('map lifecycle waypoint placement', () => {
  it('does not treat a marker drag release as a placement tap', () => {
    const listeners = new Map<string, (event: Event) => void>()
    const container = {
      addEventListener: vi.fn((type: string, handler: (event: Event) => void) => {
        listeners.set(type, handler)
      }),
      removeEventListener: vi.fn((type: string) => {
        listeners.delete(type)
      }),
      getBoundingClientRect: vi.fn(() => ({ left: 10, top: 20 })),
    } as unknown as HTMLElement
    const onEmptyMapClick = vi.fn()
    const lifecycle = createMapLifecycle({
      container,
      onMapError: vi.fn(),
      onEmptyMapClick,
    })
    lifecycle.setWaypointPlacementActive(true)
    const marker = domTarget('.maplibregl-marker')
    const pointerEvent = (pointerId: number, target: Element, x: number, y: number) => ({
      pointerId,
      target,
      clientX: x,
      clientY: y,
    } as unknown as PointerEvent)
    const clickEvent = (target: Element) => ({
      target,
      clientX: 30,
      clientY: 60,
      preventDefault: vi.fn(),
      stopImmediatePropagation: vi.fn(),
    } as unknown as MouseEvent)
    const firePointer = (name: string, event: PointerEvent): void => listeners.get(name)?.(event)

    firePointer('pointerdown', pointerEvent(1, marker, 30, 60))
    firePointer('pointermove', pointerEvent(1, marker, 42, 60))
    firePointer('pointerup', pointerEvent(1, marker, 42, 60))
    listeners.get('click')?.(clickEvent(marker))
    expect(onEmptyMapClick).not.toHaveBeenCalled()

    firePointer('pointerdown', pointerEvent(2, marker, 30, 60))
    firePointer('pointerup', pointerEvent(2, marker, 30, 60))
    listeners.get('click')?.(clickEvent(marker))
    expect(onEmptyMapClick).toHaveBeenCalledOnce()

    lifecycle.dispose()
    vi.unstubAllGlobals()
  })

  it('uses taps over markers and route lines while leaving map controls available', () => {
    const listeners = new Map<string, (event: MouseEvent) => void>()
    const container = {
      addEventListener: vi.fn((type: string, handler: (event: MouseEvent) => void) => {
        listeners.set(type, handler)
      }),
      removeEventListener: vi.fn((type: string) => {
        listeners.delete(type)
      }),
      getBoundingClientRect: vi.fn(() => ({ left: 10, top: 20 })),
    } as unknown as HTMLElement
    const onEmptyMapClick = vi.fn()
    const lifecycle = createMapLifecycle({
      container,
      onMapError: vi.fn(),
      onEmptyMapClick,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    const click = listeners.get('click')
    expect(click).toBeDefined()

    const makeEvent = (target: Element | null) => ({
      target,
      clientX: 30,
      clientY: 60,
      preventDefault: vi.fn(),
      stopImmediatePropagation: vi.fn(),
    } as unknown as MouseEvent)

    const markerClick = makeEvent(domTarget('.maplibregl-marker'))
    click?.(markerClick)
    expect(onEmptyMapClick).not.toHaveBeenCalled()

    lifecycle.setWaypointPlacementActive(true)
    const routeClick = makeEvent(null)
    const secondMarkerClick = makeEvent(domTarget('.maplibregl-marker'))
    click?.(routeClick)
    click?.(secondMarkerClick)
    const controlClick = makeEvent(domTarget('.maplibregl-ctrl'))
    click?.(controlClick)

    expect(onEmptyMapClick).toHaveBeenNthCalledWith(1, [20, 40])
    expect(onEmptyMapClick).toHaveBeenNthCalledWith(2, [20, 40])
    expect(onEmptyMapClick).toHaveBeenCalledTimes(2)
    expect(routeClick.stopImmediatePropagation).toHaveBeenCalledOnce()
    expect(secondMarkerClick.stopImmediatePropagation).toHaveBeenCalledOnce()
    expect(controlClick.stopImmediatePropagation).not.toHaveBeenCalled()
    expect(map.unproject).toHaveBeenCalledTimes(2)

    lifecycle.dispose()
    expect(listeners.has('click')).toBe(false)
    expect(listeners.has('pointerdown')).toBe(false)
    expect(listeners.has('pointermove')).toBe(false)
    expect(listeners.has('pointerup')).toBe(false)
    expect(listeners.has('pointercancel')).toBe(false)
    vi.unstubAllGlobals()
  })
})


describe('offline map startup', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('starts with a local style in airplane mode and reports the missing basemap', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    const onBasemapUnavailable = vi.fn()
    const lifecycle = createMapLifecycle({
      container: {} as HTMLElement, onMapError: vi.fn(), onEmptyMapClick: vi.fn(), onBasemapUnavailable,
    })
    const map = fakeMapState.maps.at(-1) as FakeMap
    expect(onBasemapUnavailable).toHaveBeenCalledOnce()
    expect(map.options.style).toMatchObject({ version: 8, sources: {}, layers: [] })
    await lifecycle.ready
    lifecycle.dispose()
  })

  it('falls back to a local style when the remote style never arrives', async () => {
    vi.useFakeTimers()
    let loaded: (() => void) | undefined
    const map = {
      isStyleLoaded: () => false,
      once: vi.fn((_event: string, handler: () => void) => { loaded = handler }),
      off: vi.fn(),
      setStyle: vi.fn(() => loaded?.()),
    }
    const onBasemapUnavailable = vi.fn()
    const pending = waitForMapStyleLoaded(map as never, new AbortController().signal, onBasemapUnavailable)
    expect(onBasemapUnavailable).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(4000)
    expect(onBasemapUnavailable).toHaveBeenCalledOnce()
    expect(map.setStyle).toHaveBeenCalledWith({ version: 8, sources: {}, layers: [] })
    await pending
    expect(vi.getTimerCount()).toBe(0)
  })
})
