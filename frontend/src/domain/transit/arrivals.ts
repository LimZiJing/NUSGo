import type { ShuttleArrivalSnapshot } from '@nusgo/shared'
import { SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS } from '@nusgo/shared'
import type { ArrivalPollSchedule } from './arrival-poll-schedule'

export type {
  DataFreshness,
  ShuttleArrivalObservation,
  ShuttleHeadwaySeconds,
  ShuttleRouteArrivalData,
  ShuttleArrivalSnapshot,
} from '@nusgo/shared'
export {
  SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS,
  SHUTTLE_ARRIVAL_FRESHNESS_MS,
  SHUTTLE_ARRIVAL_MAX_AGE_MS,
} from '@nusgo/shared'

function parseSnapshotVersion(version: string): { readonly timestampMs: number; readonly generation: number } | null {
  const match = version.match(/^(.*)-(\d+)$/)
  if (!match) return null
  const timestampMs = Date.parse(match[1])
  const generation = Number(match[2])
  if (!Number.isFinite(timestampMs) || !Number.isSafeInteger(generation)) return null
  return { timestampMs, generation }
}

export function isOlderShuttleArrivalSnapshot(
  candidate: ShuttleArrivalSnapshot,
  current: ShuttleArrivalSnapshot,
): boolean {
  if (candidate.snapshotVersion && current.snapshotVersion) {
    const candidateVersion = parseSnapshotVersion(candidate.snapshotVersion)
    const currentVersion = parseSnapshotVersion(current.snapshotVersion)
    if (candidateVersion && currentVersion) {
      return candidateVersion.timestampMs < currentVersion.timestampMs ||
        (candidateVersion.timestampMs === currentVersion.timestampMs &&
          candidateVersion.generation < currentVersion.generation)
    }
    return candidate.snapshotVersion < current.snapshotVersion
  }
  const candidateTime = Date.parse(candidate.refreshedAt ?? candidate.observedAt)
  const currentTime = Date.parse(current.refreshedAt ?? current.observedAt)
  return candidateTime < currentTime
}

const SHUTTLE_ARRIVAL_POLL_FLOOR_MS = 1_500
// `nextRefreshAt` marks when the backend starts its next cycle; give that cycle time to publish.
const SHUTTLE_ARRIVAL_PUBLISH_BUFFER_MS = 1_000

/**
 * Times the next poll from the backend's own refresh window. A snapshot received after that
 * window has already elapsed is flagged for a short catch-up retry, because the next backend
 * cycle may still be in flight.
 */
export function getShuttleArrivalPollSchedule(
  snapshot: ShuttleArrivalSnapshot,
  _receivedAtMs: number,
  nowMs: number,
): ArrivalPollSchedule {
  const refreshedAtMs = snapshot.refreshedAt === undefined ? Number.NaN : Date.parse(snapshot.refreshedAt)
  const nextRefreshAtMs = snapshot.nextRefreshAt === undefined ? Number.NaN : Date.parse(snapshot.nextRefreshAt)
  const targetAtMs = Math.max(
    Number.isFinite(nextRefreshAtMs) ? nextRefreshAtMs + SHUTTLE_ARRIVAL_PUBLISH_BUFFER_MS : Number.NEGATIVE_INFINITY,
    Date.parse(snapshot.expiresAt),
  )
  if (!Number.isFinite(refreshedAtMs) || !Number.isFinite(targetAtMs)) {
    return { delayMs: SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS, catchUp: false }
  }
  const delayMs = targetAtMs - nowMs
  if (delayMs < SHUTTLE_ARRIVAL_POLL_FLOOR_MS) return { delayMs: 0, catchUp: true }
  return {
    delayMs: Math.min(delayMs, SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS + SHUTTLE_ARRIVAL_PUBLISH_BUFFER_MS),
    catchUp: false,
  }
}
