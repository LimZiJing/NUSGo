import type { PublicBusArrivalSnapshot } from '../../domain/transit/public-bus-arrivals.js'

export interface PublicBusArrivalStopRequest {
  readonly stopId: string
  readonly stopName: string
}

export interface PublicBusArrivalRequestOptions {
  /** Require a read that starts no earlier than this call instead of a fresh cache hit. */
  readonly bypassCache?: boolean
}

export interface PublicBusArrivalClient {
  getArrivals(
    stops: readonly PublicBusArrivalStopRequest[],
    signal: AbortSignal,
    options?: PublicBusArrivalRequestOptions,
  ): Promise<PublicBusArrivalSnapshot>
}
