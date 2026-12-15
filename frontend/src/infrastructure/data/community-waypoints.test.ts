import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { loadCommunityWaypoints } from './community-waypoints'
import type { JsonFetcher } from './loaders'

const validFeature = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [103.7764, 1.2966] },
  properties: {
    id: 'cw-7f0d8a24-93de-4e30-a02c-6f8cbd064120',
    category: 'water_cooler',
    updatedAt: '2026-10-30',
  },
}

const validCollection = { type: 'FeatureCollection', features: [validFeature] }

function createFetcher(payload: unknown): JsonFetcher {
  return vi.fn().mockResolvedValue(payload)
}

describe('loadCommunityWaypoints', () => {
  it('fetches the public collection and returns validated Community Waypoints', async () => {
    const signal = new AbortController().signal
    const fetcher = createFetcher(validCollection)

    const waypoints = await loadCommunityWaypoints(signal, fetcher)

    expect(fetcher).toHaveBeenCalledWith('/data/community-waypoints.geojson', signal, 'Community waypoints')
    expect(waypoints).toEqual([{
      id: 'cw-7f0d8a24-93de-4e30-a02c-6f8cbd064120',
      displayLabel: 'Water cooler',
      category: 'water_cooler',
      coordinate: { longitude: 103.7764, latitude: 1.2966 },
      updatedAt: '2026-10-30',
    }])
  })

  it('returns an empty list for a valid empty collection', async () => {
    await expect(loadCommunityWaypoints(
      new AbortController().signal,
      createFetcher({ type: 'FeatureCollection', features: [] }),
    )).resolves.toEqual([])
  })

  it('rejects a malformed feature', async () => {
    await expect(loadCommunityWaypoints(
      new AbortController().signal,
      createFetcher({ type: 'FeatureCollection', features: [{ type: 'Feature' }] }),
    )).rejects.toThrow('features[0].geometry')
  })

  it('rejects duplicate Community Waypoint IDs', async () => {
    await expect(loadCommunityWaypoints(
      new AbortController().signal,
      createFetcher({ type: 'FeatureCollection', features: [validFeature, validFeature] }),
    )).rejects.toThrow('must be unique within the collection')
  })

  it('rejects unsupported categories', async () => {
    const unsupported = {
      ...validFeature,
      properties: { ...validFeature.properties, category: 'staff_room' },
    }

    await expect(loadCommunityWaypoints(
      new AbortController().signal,
      createFetcher({ type: 'FeatureCollection', features: [unsupported] }),
    )).rejects.toThrow('must be a supported Community Waypoint category')
  })

  it('preserves fetch failures instead of presenting them as an empty collection', async () => {
    await expect(loadCommunityWaypoints(
      new AbortController().signal,
      vi.fn().mockRejectedValue(new Error('Community Waypoints request failed: 404')),
    )).rejects.toThrow('Community Waypoints request failed: 404')
  })

  it('preserves cancellation as an abort', async () => {
    const controller = new AbortController()
    const fetcher: JsonFetcher = (_path, signal) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
    })

    const pending = loadCommunityWaypoints(controller.signal, fetcher)
    controller.abort()

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('loads the checked-in public dataset', async () => {
    const dataset: unknown = JSON.parse(readFileSync(
      new URL('../../../public/data/community-waypoints.geojson', import.meta.url),
      'utf8',
    ))

    await expect(loadCommunityWaypoints(
      new AbortController().signal,
      createFetcher(dataset),
    )).resolves.toEqual([
      {
        id: 'cw-17293eac-a98b-4c82-8bbb-b43974b3ca87',
        displayLabel: 'Printing / photocopying · PGP MPSH / Minimart · Basement 1',
        category: 'printing',
        coordinate: { longitude: 103.7811238487892, latitude: 1.290637060820501 },
        updatedAt: '2026-11-13',
        building: 'PGP MPSH / Minimart',
        floor: -1,
      },
      {
        id: 'cw-f76581f1-a0c1-4538-8e85-9bc40646a28e',
        displayLabel: 'Printing / photocopying · E3 · Floor 6',
        category: 'printing',
        coordinate: { longitude: 103.7717981, latitude: 1.2993791 },
        updatedAt: '2026-11-29',
        building: 'E3',
        floor: 6,
        services: ['print', 'photocopy'],
        colour: true,
        grayscalePriceCentsPerPage: 5,
        colourPriceCentsPerPage: 50,
      },
      {
        id: 'cw-a5cabba6-cd44-4b5b-8ffe-22a976b02db2',
        displayLabel: 'Water cooler · E4 · Floor 4',
        category: 'water_cooler',
        coordinate: { longitude: 103.77170061731056, latitude: 1.298937124889676 },
        updatedAt: '2026-11-29',
        building: 'E4',
        floor: 4,
      },
      {
        id: 'cw-395a7593-95cb-4ab7-baba-0374084ec673',
        displayLabel: 'Water cooler · Town Plaza · Ground floor',
        category: 'water_cooler',
        coordinate: { longitude: 103.7737746, latitude: 1.3043972 },
        updatedAt: '2026-11-29',
        building: 'Town Plaza',
        floor: 0,
      },
      {
        id: 'cw-63a580c1-3de7-4f96-a4c9-527d31cea0b1',
        displayLabel: 'Toilet · Yusof Ishak House · Floor 4',
        category: 'toilet',
        coordinate: { longitude: 103.7749843, latitude: 1.2986209 },
        updatedAt: '2026-11-29',
        building: 'Yusof Ishak House',
        floor: 4,
        bidet: true,
      },
      {
        id: 'cw-2ebffadb-383e-4442-8fb2-181bf3ca2e7f',
        displayLabel: 'Water cooler · Yusof Ishak House · Floor 4',
        category: 'water_cooler',
        coordinate: { longitude: 103.7750961, latitude: 1.2987238 },
        updatedAt: '2026-11-29',
        building: 'Yusof Ishak House',
        floor: 4,
      },
    ])
  })
})
