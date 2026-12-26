import type { PublicBusArrivalSnapshot } from '@nusgo/shared'
import { PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS } from '@nusgo/shared'
import type { ArrivalPollSchedule } from './arrival-poll-schedule'

export type {
  PublicBusServiceArrivalStatus,
  PublicBusEstimatedArrival,
  PublicBusServiceArrival,
  PublicBusStopArrivalData,
  PublicBusArrivalSnapshot,
} from '@nusgo/shared'
export {
  PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS,
  PUBLIC_BUS_ARRIVAL_FRESHNESS_MS,
  PUBLIC_BUS_ARRIVAL_MAX_AGE_MS,
} from '@nusgo/shared'

export function isOlderPublicBusArrivalSnapshot(
  candidate: PublicBusArrivalSnapshot,
  current: PublicBusArrivalSnapshot,
): boolean {
  return Date.parse(candidate.refreshedAt) < Date.parse(current.refreshedAt)
}

const PUBLIC_BUS_ARRIVAL_POLL_FLOOR_MS = 1_000

/**
 * Times the next poll from the snapshot's remaining server TTL (`expiresAt` relative to
 * `refreshedAt`). Both timestamps come from the server, so a skewed client clock does not
 * change the wait; only the client's own elapsed time since receipt is subtracted.
 */
export function getPublicBusArrivalPollSchedule(
  snapshot: PublicBusArrivalSnapshot,
  receivedAtMs: number,
  nowMs: number,
): ArrivalPollSchedule {
  const windowMs = Date.parse(snapshot.expiresAt) - Date.parse(snapshot.refreshedAt)
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    return { delayMs: PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS, catchUp: false }
  }
  const remainingMs = windowMs - Math.max(0, nowMs - receivedAtMs)
  if (remainingMs < PUBLIC_BUS_ARRIVAL_POLL_FLOOR_MS) return { delayMs: 0, catchUp: true }
  return { delayMs: Math.min(remainingMs, PUBLIC_BUS_ARRIVAL_REFRESH_INTERVAL_MS), catchUp: false }
}
