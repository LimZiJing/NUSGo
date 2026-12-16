import { buildApiUrl } from '../api/api-url'
import type {
  PublicBusArrivalSnapshot,
  PublicBusEstimatedArrival,
  PublicBusServiceArrival,
  PublicBusServiceArrivalStatus,
} from '../../domain/transit/public-bus-arrivals.js'
import {
  isOlderPublicBusArrivalSnapshot,
  PUBLIC_BUS_ARRIVAL_MAX_AGE_MS,
  PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS,
} from '../../domain/transit/public-bus-arrivals.js'
import type {
  PublicBusArrivalClient,
  PublicBusArrivalStopRequest,
} from '../../app/contracts/public-bus-arrivals.js'

export class PublicBusArrivalFetchError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'PublicBusArrivalFetchError'
  }
}

interface PublicBusArrivalClientOptions {
  readonly apiOrigin?: string
  readonly endpoint?: string
  readonly cacheTtlMs?: number
  readonly now?: () => number
  readonly fetcher?: typeof fetch
}

interface CachedPublicBusSnapshot {
  readonly snapshot: PublicBusArrivalSnapshot
  /** Client cache expiry per stop ID, bounded by that stop's server expiry and the client TTL. */
  readonly stopCacheExpiresAt: Readonly<Record<string, number>>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseTimestamp(value: unknown, label: string): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Public bus arrival response has an invalid ${label}`)
  }
  return value
}

function parseStatus(value: unknown): PublicBusServiceArrivalStatus {
  if (value === 'live' || value === 'no-estimate' || value === 'not-in-operation' || value === 'provider-error') return value
  throw new Error('Public bus arrival response has an invalid status')
}

function parseService(value: unknown): PublicBusServiceArrival {
  if (!isRecord(value) || !Array.isArray(value.arrivals)) throw new Error('Public bus arrival response has an invalid service')
  const arrivals: PublicBusEstimatedArrival[] = value.arrivals.map((arrival) => {
    if (!isRecord(arrival)) throw new Error('Public bus arrival response has an invalid arrival')
    if (typeof arrival.monitored !== 'boolean') throw new Error('Public bus arrival response has an invalid monitored flag')
    return {
      estimatedAt: parseTimestamp(arrival.estimatedAt, 'estimatedAt'),
      monitored: arrival.monitored === true,
    }
  })
  const status = parseStatus(value.status)
  if (status !== 'not-in-operation' || value.nextStartAt === undefined) return { status, arrivals }
  return { status, arrivals, nextStartAt: parseTimestamp(value.nextStartAt, 'nextStartAt') }
}

function parseSnapshot(input: unknown): PublicBusArrivalSnapshot {
  if (!isRecord(input) || input.source !== 'lta-datamall' || !isRecord(input.stops)) {
    throw new Error('Public bus arrival response was invalid')
  }
  const observedAt = parseTimestamp(input.observedAt, 'observedAt')
  const expiresAt = parseTimestamp(input.expiresAt, 'expiresAt')
  const refreshedAt = parseTimestamp(input.refreshedAt, 'refreshedAt')
  if (Date.parse(expiresAt) <= Date.parse(observedAt)) throw new Error('Public bus arrival response has an invalid expiry range')

  const stops: Record<string, PublicBusArrivalSnapshot['stops'][string]> = {}
  for (const [stopId, stopValue] of Object.entries(input.stops)) {
    if (!isRecord(stopValue) || !isRecord(stopValue.services)) throw new Error(`Public bus arrival response has an invalid stop: ${stopId}`)
    const stopObservedAt = parseTimestamp(stopValue.observedAt, `${stopId}.observedAt`)
    const stopExpiresAt = parseTimestamp(stopValue.expiresAt, `${stopId}.expiresAt`)
    if (Date.parse(stopExpiresAt) <= Date.parse(stopObservedAt)) throw new Error(`Public bus arrival response has an invalid expiry range for ${stopId}`)
    const services: Record<string, PublicBusServiceArrival> = {}
    for (const [serviceNumber, serviceValue] of Object.entries(stopValue.services)) {
      services[serviceNumber] = parseService(serviceValue)
    }
    stops[stopId] = { observedAt: stopObservedAt, expiresAt: stopExpiresAt, services }
  }
  return { source: 'lta-datamall', observedAt, expiresAt, refreshedAt, stops }
}

function hasStops(snapshot: PublicBusArrivalSnapshot, stops: readonly PublicBusArrivalStopRequest[]): boolean {
  return stops.every((stop) => Object.prototype.hasOwnProperty.call(snapshot.stops, stop.stopId))
}

function selectStops(snapshot: PublicBusArrivalSnapshot, stops: readonly PublicBusArrivalStopRequest[]): PublicBusArrivalSnapshot {
  const selectedStops: Record<string, PublicBusArrivalSnapshot['stops'][string]> = {}
  let observedAt = snapshot.observedAt
  let expiresAt = snapshot.expiresAt
  for (const [index, stop] of stops.entries()) {
    const stopData = snapshot.stops[stop.stopId] ?? {
      observedAt: snapshot.observedAt,
      expiresAt: snapshot.expiresAt,
      services: {},
    }
    selectedStops[stop.stopId] = stopData
    if (index === 0) {
      observedAt = stopData.observedAt
      expiresAt = stopData.expiresAt
      continue
    }
    if (Date.parse(stopData.observedAt) < Date.parse(observedAt)) observedAt = stopData.observedAt
    if (Date.parse(stopData.expiresAt) < Date.parse(expiresAt)) expiresAt = stopData.expiresAt
  }
  return { ...snapshot, observedAt, expiresAt, stops: selectedStops }
}

function mergeSnapshot(
  current: CachedPublicBusSnapshot | null,
  incoming: PublicBusArrivalSnapshot,
  nowMs: number,
  cacheTtlMs: number,
): CachedPublicBusSnapshot {
  if (current && isOlderPublicBusArrivalSnapshot(incoming, current.snapshot)) return current
  const stops: Record<string, PublicBusArrivalSnapshot['stops'][string]> = {}
  const stopCacheExpiresAt: Record<string, number> = {}
  if (current) {
    for (const [stopId, stopData] of Object.entries(current.snapshot.stops)) {
      const stopExpiresAt = current.stopCacheExpiresAt[stopId]
      if (stopExpiresAt !== undefined && stopExpiresAt > nowMs) {
        stops[stopId] = stopData
        stopCacheExpiresAt[stopId] = stopExpiresAt
      }
    }
  }
  for (const [stopId, stopData] of Object.entries(incoming.stops)) {
    stops[stopId] = stopData
    stopCacheExpiresAt[stopId] = Math.min(Date.parse(stopData.expiresAt), nowMs + cacheTtlMs)
  }
  return { snapshot: { ...incoming, stops }, stopCacheExpiresAt }
}

function hasFreshStops(
  cached: CachedPublicBusSnapshot,
  stops: readonly PublicBusArrivalStopRequest[],
  nowMs: number,
): boolean {
  return stops.every((stop) => {
    const stopExpiresAt = cached.stopCacheExpiresAt[stop.stopId]
    return cached.snapshot.stops[stop.stopId] !== undefined &&
      stopExpiresAt !== undefined && stopExpiresAt > nowMs
  })
}

export function createPublicBusArrivalClient(
  options: PublicBusArrivalClientOptions = {},
): PublicBusArrivalClient {
  const endpoint = options.endpoint ?? buildApiUrl('/api/public-bus-arrivals', options.apiOrigin)
  const cacheTtlMs = options.cacheTtlMs ?? PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS
  const now = options.now ?? Date.now
  const fetcher = options.fetcher ?? fetch
  let cached: CachedPublicBusSnapshot | null = null
  let inFlight: Promise<void> | null = null
  let completedReads = 0

  const readSnapshot = async (
    stops: readonly PublicBusArrivalStopRequest[],
    signal: AbortSignal,
    bypassCache: boolean,
  ): Promise<void> => {
    const completedReadsBefore = completedReads
    while (true) {
      signal.throwIfAborted()
      if (bypassCache) {
        if (completedReads > completedReadsBefore && cached && hasStops(cached.snapshot, stops)) return
      } else if (cached && hasFreshStops(cached, stops, now())) {
        return
      }
      if (!inFlight) break
      const pendingRequest = inFlight
      try {
        await pendingRequest
      } catch {
        // Retry for this active caller if the shared request fails.
        signal.throwIfAborted()
      }
    }
    signal.throwIfAborted()
    const request = fetcher(
      `${endpoint}?stops=${encodeURIComponent(JSON.stringify(stops))}`,
      { signal },
    ).then(async (response) => {
      if (!response.ok) throw new Error(`Public bus arrival request failed: ${response.status}`)
      const snapshot = parseSnapshot(await response.json() as unknown)
      if (now() - Date.parse(snapshot.expiresAt) > PUBLIC_BUS_ARRIVAL_MAX_AGE_MS) {
        throw new Error('Public bus arrival response is too old to use')
      }
      cached = mergeSnapshot(cached, snapshot, now(), cacheTtlMs)
      completedReads += 1
    }).catch((error: unknown) => {
      if (error instanceof Error && error.name === 'AbortError') throw error
      throw new PublicBusArrivalFetchError('Live public bus arrival data could not be fetched', { cause: error })
    })
    inFlight = request
    try {
      await request
    } finally {
      if (inFlight === request) inFlight = null
    }
  }

  return {
    async getArrivals(stops, signal, requestOptions) {
      const uniqueStops = [...new Map(stops.map((stop) => [stop.stopId, stop])).values()]
      if (uniqueStops.length === 0) throw new PublicBusArrivalFetchError('At least one public bus stop is required')
      const bypassCache = requestOptions?.bypassCache === true
      if (bypassCache || !cached || !hasFreshStops(cached, uniqueStops, now())) {
        await readSnapshot(uniqueStops, signal, bypassCache)
      }
      if (!cached || !hasStops(cached.snapshot, uniqueStops)) {
        throw new PublicBusArrivalFetchError('Live public bus arrival data did not include the requested stops')
      }
      return selectStops(cached.snapshot, uniqueStops)
    },
  }
}
