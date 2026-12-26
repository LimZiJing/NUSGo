import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import {
  loadBuildingCatalogue,
  loadTransitMapData,
  loadTransitNetworkData,
  loadTransitRouteGeometry,
  loadVenueData,
  type JsonFetcher,
} from './loaders'
import { TransitValidationError } from '@nusgo/shared/transit/model'
import { VenueValidationError } from '@nusgo/shared/venue/validation'
import { linkVenuesToBuildings } from '../../domain/venue/building-links'

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
}

const network = readJson('../../../public/data/shuttle-network.json')
const geometry = readJson('../../../public/data/shuttle-routes.geojson')
const venues = readJson('../../../public/data/venues.json')
const foods = readJson('../../../public/data/food.json')
const buildings = readJson('../../../public/data/buildings.json')

function createFetcher(payloads: Record<string, unknown>): JsonFetcher {
  return async (path) => {
    if (!(path in payloads)) throw new Error(`Unexpected resource: ${path}`)
    return payloads[path]
  }
}

describe('data loaders', () => {
  it('fetches unknown JSON, validates it, and returns an owned transit index', async () => {
    const calls: string[] = []
    const fetcher: JsonFetcher = async (path) => {
      calls.push(path)
      if (path === '/data/shuttle-network.json') return network
      if (path === '/data/shuttle-routes.geojson') return geometry
      throw new Error(`Unexpected resource: ${path}`)
    }
    const result = await loadTransitMapData(new AbortController().signal, fetcher)

    expect(calls).toEqual(['/data/shuttle-network.json', '/data/shuttle-routes.geojson'])
    expect(result.network).toBe(result.index.network)
    expect(Object.isFrozen(result.network)).toBe(true)
    expect(result.network.routes.length).toBeGreaterThan(0)
    expect(result.geometry?.features.length).toBe(result.network.routes.length)
    expect(result.index.routeById.get('A1')?.id).toBe('A1')
    expect(result.index.stopById.get('KR-MRT')?.id).toBe('KR-MRT')
  })

  it('loads only the transit network on startup and defers route geometry', async () => {
    const calls: string[] = []
    const fetcher: JsonFetcher = async (path) => {
      calls.push(path)
      if (path === '/data/shuttle-network.json') return network
      throw new Error(`Unexpected resource: ${path}`)
    }

    const result = await loadTransitNetworkData(new AbortController().signal, fetcher)

    expect(calls).toEqual(['/data/shuttle-network.json'])
    expect(result.geometry).toBeNull()
    expect(result.network.routes.length).toBeGreaterThan(0)
    expect(result.index.routeById.get('A1')?.id).toBe('A1')
    expect(result.index.stopById.get('KR-MRT')?.id).toBe('KR-MRT')
  })

  it('loads and validates route geometry on demand against the loaded network', async () => {
    const signal = new AbortController().signal
    const startup = await loadTransitNetworkData(
      signal,
      createFetcher({ '/data/shuttle-network.json': network }),
    )
    const calls: string[] = []
    const geometryResult = await loadTransitRouteGeometry(startup.network, signal, async (path) => {
      calls.push(path)
      if (path === '/data/shuttle-routes.geojson') return geometry
      throw new Error(`Unexpected resource: ${path}`)
    })

    expect(calls).toEqual(['/data/shuttle-routes.geojson'])
    expect(geometryResult.features.length).toBe(startup.network.routes.length)
    expect(geometryResult.features[0]?.properties.routeId).toBe('A1')

    await expect(loadTransitRouteGeometry(
      startup.network,
      signal,
      createFetcher({ '/data/shuttle-routes.geojson': { type: 'FeatureCollection', features: [] } }),
    )).rejects.toBeInstanceOf(TransitValidationError)
  })

  it('validates venue JSON before exposing it to consumers', async () => {
    const result = await loadVenueData(
      new AbortController().signal,
      createFetcher({ 'data/venues.json': venues, 'data/food.json': foods, 'data/buildings.json': buildings }),
    )

    expect(result.venueCount).toBeGreaterThan(0)
    expect(result.venues['yih-central-square']).toMatchObject({
      kind: 'food',
      name: 'YIH (Central Square)',
      foodType: 'canteen',
      location: { x: 103.77477, y: 1.2985 },
    })
    expect(result.venues.Frontier).toBeUndefined()
    expect(linkVenuesToBuildings(result.venues, result.buildings!).wholeBuildingVenueCodes.has('Frontier')).toBe(true)
    expect(result.venues['frontier-canteen']).toMatchObject({
      kind: 'food',
      name: 'Frontier',
      foodType: 'canteen',
      location: { x: 103.78067, y: 1.29647 },
    })
    expect(result.venues['COM1-0210']).toMatchObject({ kind: 'room', roomName: 'Seminar Room 10 (Active Learning Room)' })
    expect(result.venues['Y-DanceStu']).toMatchObject({ kind: 'room', floor: 0 })
    expect(result.venues['Y-Studio3']).toMatchObject({ kind: 'room', floor: 0 })
    expect(result.venues['Y-Studio5']).toMatchObject({ kind: 'room', floor: 0 })
    expect(result.venues['S13-M-08']).toMatchObject({ kind: 'room', floor: 1 })
    expect(result.venues['AS4-B107']).toMatchObject({ kind: 'room', floor: -1 })
  })

  it('loads the building catalogue with the venues and indexes it for search', async () => {
    const result = await loadVenueData(
      new AbortController().signal,
      createFetcher({
        'data/venues.json': venues,
        'data/food.json': foods,
        'data/buildings.json': buildings,
      }),
    )

    expect(result.buildings?.byId.get('com3')?.name).toBe('COM3')
    expect(result.buildings?.byId.get('cendana-college')?.parts).toHaveLength(5)
  })

  it('still loads venues when the building catalogue is unavailable or invalid', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const venueInputs = { 'data/venues.json': venues, 'data/food.json': foods }
    const unavailable = await loadVenueData(new AbortController().signal, createFetcher(venueInputs))
    const invalid = await loadVenueData(
      new AbortController().signal,
      createFetcher({ ...venueInputs, 'data/buildings.json': { version: 1 } }),
    )
    errors.mockRestore()

    expect(unavailable.venueCount).toBeGreaterThan(0)
    expect(unavailable.buildings?.entries).toEqual([])
    expect(invalid.buildings?.entries).toEqual([])
  })

  it('still loads validated venues when the food catalogue is unavailable or invalid', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const unavailable = await loadVenueData(
      new AbortController().signal,
      createFetcher({ 'data/venues.json': venues, 'data/buildings.json': buildings }),
    )
    const invalid = await loadVenueData(
      new AbortController().signal,
      createFetcher({
        'data/venues.json': venues,
        'data/food.json': {
          broken: { name: 'Broken', foodType: 'cafe', location: { x: 103, y: 1 } },
        },
        'data/buildings.json': buildings,
      }),
    )

    expect(unavailable.venueCount).toBeGreaterThan(0)
    expect(unavailable.venues['yih-central-square']).toBeUndefined()
    expect(invalid.venueCount).toBeGreaterThan(0)
    expect(invalid.venues['yih-central-square']).toBeUndefined()
    expect(errors).toHaveBeenCalledTimes(2)
    errors.mockRestore()
  })

  it('does not swallow an abort while loading the building catalogue', async () => {
    const controller = new AbortController()
    const fetcher: JsonFetcher = async (path) => {
      if (path === 'data/venues.json') return venues
      if (path === 'data/food.json') return foods
      controller.abort()
      throw new DOMException('Aborted', 'AbortError')
    }

    await expect(loadVenueData(controller.signal, fetcher)).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('does not swallow an abort while loading the food catalogue', async () => {
    const controller = new AbortController()
    const fetcher: JsonFetcher = async (path) => {
      if (path === 'data/venues.json') return venues
      controller.abort()
      throw new DOMException('Aborted', 'AbortError')
    }

    await expect(loadVenueData(controller.signal, fetcher)).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('starts transit fetches in parallel and validates network errors first', async () => {
    const calls: string[] = []
    const malformedNetwork = { ...(network as Record<string, unknown>), version: 2 }
    const malformedGeometry = { type: 'NotFeatureCollection', features: [] }
    const fetcher: JsonFetcher = (path) => {
      calls.push(path)
      const payload = path.includes('network') ? malformedNetwork : malformedGeometry
      const delay = path.includes('network') ? 20 : 0
      return new Promise((resolve) => {
        setTimeout(() => resolve(payload), delay)
      })
    }

    const pending = loadTransitMapData(new AbortController().signal, fetcher)
    expect(calls).toEqual([
      '/data/shuttle-network.json',
      '/data/shuttle-routes.geojson',
    ])
    await expect(pending).rejects.toThrow('Transit network version must be 1: 2')
  })

  it('validates the building catalogue before exposing it to consumers', async () => {
    const calls: string[] = []
    const result = await loadBuildingCatalogue(new AbortController().signal, async (path, _signal, name) => {
      calls.push(`${path}|${name}`)
      return buildings
    })

    expect(calls).toEqual(['data/buildings.json|Building catalogue'])
    expect(result.version).toBe(1)
    expect(Object.isFrozen(result.buildings)).toBe(true)

    await expect(loadBuildingCatalogue(
      new AbortController().signal,
      createFetcher({ 'data/buildings.json': { version: 1, buildings: [{ id: '' }] } }),
    )).rejects.toBeInstanceOf(VenueValidationError)
  })

  it('rejects malformed resources independently', async () => {
    const malformedNetwork = {
      ...(network as Record<string, unknown>),
      routes: [{ ...(network as { routes: Array<Record<string, unknown>> }).routes[0], color: 'not-a-color' }],
    }
    const malformedVenues = { 'BROKEN-1': { roomName: '' } }

    await expect(loadTransitMapData(
      new AbortController().signal,
      createFetcher({
        '/data/shuttle-network.json': malformedNetwork,
        '/data/shuttle-routes.geojson': geometry,
      }),
    )).rejects.toBeInstanceOf(TransitValidationError)

    await expect(loadVenueData(
      new AbortController().signal,
      createFetcher({
        'data/venues.json': malformedVenues,
        'data/food.json': foods,
      }),
    )).rejects.toBeInstanceOf(VenueValidationError)

    await expect(loadTransitMapData(
      new AbortController().signal,
      createFetcher({
        '/data/shuttle-network.json': network,
        '/data/shuttle-routes.geojson': { type: 'FeatureCollection', features: [] },
      }),
    )).rejects.toThrow(/one feature per route/)
  })
})
