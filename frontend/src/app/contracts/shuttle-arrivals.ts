import type { ShuttleArrivalSnapshot } from '../../domain/transit/arrivals.js'

export interface ShuttleArrivalStopRequest {
  readonly stopId: string
  readonly stopName: string
}

export interface ShuttleArrivalRequestOptions {
  /** Require a read that starts no earlier than this call instead of a fresh cache hit. */
  readonly bypassCache?: boolean
}

export interface ShuttleArrivalClient {
  getArrivals(
    stops: readonly ShuttleArrivalStopRequest[],
    signal: AbortSignal,
    options?: ShuttleArrivalRequestOptions,
  ): Promise<ShuttleArrivalSnapshot>
}
