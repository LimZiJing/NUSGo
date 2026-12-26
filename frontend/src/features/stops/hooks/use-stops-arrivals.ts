import { useEffect, useRef, useState } from 'react'
import type { ArrivalPollSchedule } from '../../../domain/transit/arrival-poll-schedule'
import {
  isOlderShuttleArrivalSnapshot,
  SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS,
  type ShuttleArrivalSnapshot,
} from '../../../domain/transit/arrivals'

export interface StopsArrivalStopRequest {
  readonly stopId: string
  readonly stopName: string
}

export interface StopsArrivalRequestOptions {
  /** Ask the loader for a read that starts no earlier than this call instead of a cache hit. */
  readonly bypassCache?: boolean
}

export type StopsArrivalLoader<TSnapshot = ShuttleArrivalSnapshot> = (
  stops: readonly StopsArrivalStopRequest[],
  signal: AbortSignal,
  options?: StopsArrivalRequestOptions,
) => Promise<TSnapshot>

export type StopsArrivalSchedule<TSnapshot> = (
  snapshot: TSnapshot,
  receivedAtMs: number,
  nowMs: number,
) => ArrivalPollSchedule

export type StopsArrivalsStatus = 'idle' | 'loading' | 'refreshing' | 'ready' | 'error'

export interface StopsArrivalsState<TSnapshot = ShuttleArrivalSnapshot> {
  readonly status: StopsArrivalsStatus
  readonly snapshot: TSnapshot | null
  /** Polls that have failed in a row since the last success; a refresh in flight keeps the count. */
  readonly failedPolls: number
  // When the current snapshot reached the client; countdowns are pinned to this, not the clock.
  readonly snapshotReceivedAtMs: number | null
  readonly nowMs: number
}

interface ArrivalRequestState<TSnapshot> {
  readonly stopKey: string | null
  readonly status: StopsArrivalsStatus
  readonly snapshot: TSnapshot | null
  readonly failedPolls: number
  readonly receivedAtMs: number | null
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

const STOP_SET_DEBOUNCE_MS = 150
// Slow clock for staleness and service windows. Displayed arrival times never use it.
const CLOCK_INTERVAL_MS = 30_000
// A backend refresh cycle can still be in flight just past its window; retry briefly.
const CATCH_UP_RETRY_DELAY_MS = 2_000
const MAX_CATCH_UP_RETRIES = 2
// Focus frequently follows a foreground event; a just-completed foreground refresh absorbs it.
const FOREGROUND_REFRESH_DEDUPE_MS = 1_000

const DEFAULT_SCHEDULE: StopsArrivalSchedule<unknown> = () => ({
  delayMs: SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS,
  catchUp: false,
})

export function useStopsArrivals<TSnapshot = ShuttleArrivalSnapshot>(
  loadArrivals: StopsArrivalLoader<TSnapshot>,
  active: boolean,
  stops: readonly StopsArrivalStopRequest[],
  isOlderSnapshot: (candidate: TSnapshot, current: TSnapshot) => boolean = isOlderShuttleArrivalSnapshot as (
    candidate: TSnapshot,
    current: TSnapshot,
  ) => boolean,
  getSchedule: StopsArrivalSchedule<TSnapshot> = DEFAULT_SCHEDULE as StopsArrivalSchedule<TSnapshot>,
): StopsArrivalsState<TSnapshot> {
  const [state, setState] = useState<ArrivalRequestState<TSnapshot>>(() => ({
    stopKey: null,
    status: 'idle',
    snapshot: null,
    failedPolls: 0,
    receivedAtMs: null,
  }))
  const [nowMs, setNowMs] = useState(() => Date.now())
  const requestedStopKey = stops
    .map(({ stopId, stopName }) => `${stopId}\u0000${stopName}`)
    .sort()
    .join('\u0001')
  // The polled stop set only follows the request while the view is active, so polling keeps
  // running in the background after the user leaves without chasing map pans elsewhere.
  const [polled, setPolled] = useState(() => active
    ? { stopKey: requestedStopKey, stops }
    : { stopKey: null as string | null, stops: [] as readonly StopsArrivalStopRequest[] })
  if (active && polled.stopKey !== requestedStopKey) {
    setPolled({ stopKey: requestedStopKey, stops })
  }
  const stopKey = polled.stopKey ?? ''
  const hasActiveStops = polled.stops.length > 0
  // Location updates can recreate this array without changing the request.
  const latestStopsRef = useRef(polled.stops)
  const previousStopKeyRef = useRef<string | null>(null)

  useEffect(() => {
    latestStopsRef.current = polled.stops
  }, [polled.stops])

  useEffect(() => {
    if (!hasActiveStops) return

    let disposed = false
    let refreshTimer: ReturnType<typeof setTimeout> | null = null
    let stopSetTimer: ReturnType<typeof setTimeout> | null = null
    let controller: AbortController | null = null
    let loading = false
    let loadingStartedFromForeground = false
    let refreshAfterCurrentLoad = false
    let catchUpRetries = 0
    let lastForegroundRefreshCompletedAt: number | null = null
    let lastScheduleSnapshot: TSnapshot | null = null
    let lastScheduleReceivedAtMs: number | null = null

    const scheduleNextLoad = (delayMs: number): void => {
      refreshTimer = setTimeout(() => {
        refreshTimer = null
        // Timer-driven polls pause while the page is hidden; returning to the foreground loads immediately.
        if (document.visibilityState === 'hidden') return
        void load(false, true)
      }, delayMs)
    }

    const nextPollDelayMs = (): number => {
      if (lastScheduleSnapshot === null || lastScheduleReceivedAtMs === null) {
        return SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS
      }
      const schedule = getSchedule(lastScheduleSnapshot, lastScheduleReceivedAtMs, Date.now())
      if (!schedule.catchUp) {
        catchUpRetries = 0
        return schedule.delayMs
      }
      if (catchUpRetries < MAX_CATCH_UP_RETRIES) {
        catchUpRetries += 1
        return CATCH_UP_RETRY_DELAY_MS
      }
      catchUpRetries = 0
      return SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS
    }

    const load = async (foregroundRefresh = false, bypassCache = false): Promise<void> => {
      if (disposed || loading) return
      loading = true
      loadingStartedFromForeground = foregroundRefresh
      controller = new AbortController()
      const requestController = controller
      setState((previous) => ({
        stopKey,
        status: previous.stopKey === stopKey && previous.snapshot ? 'refreshing' : 'loading',
        snapshot: previous.stopKey === stopKey ? previous.snapshot : null,
        failedPolls: previous.stopKey === stopKey ? previous.failedPolls : 0,
        receivedAtMs: previous.stopKey === stopKey ? previous.receivedAtMs : null,
      }))

      let failed = false
      try {
        const snapshot = await loadArrivals(
          latestStopsRef.current,
          controller.signal,
          bypassCache ? { bypassCache: true } : undefined,
        )
        if (disposed) return
        const receivedAtMs = Date.now()
        setNowMs(receivedAtMs)
        const previousForSchedule = lastScheduleSnapshot
        const keepPreviousForSchedule = previousForSchedule !== null && isOlderSnapshot(snapshot, previousForSchedule)
        if (!keepPreviousForSchedule) {
          lastScheduleSnapshot = snapshot
          lastScheduleReceivedAtMs = receivedAtMs
        }
        setState((previous) => {
          const keepPrevious = previous.stopKey === stopKey && previous.snapshot !== null &&
            isOlderSnapshot(snapshot, previous.snapshot)
          return {
            stopKey,
            status: 'ready',
            snapshot: keepPrevious ? previous.snapshot : snapshot,
            failedPolls: 0,
            receivedAtMs: keepPrevious ? previous.receivedAtMs : receivedAtMs,
          }
        })
      } catch (error: unknown) {
        if (disposed || isAbortError(error)) return
        failed = true
        setState((previous) => ({
          stopKey,
          status: 'error',
          snapshot: previous.stopKey === stopKey ? previous.snapshot : null,
          failedPolls: previous.stopKey === stopKey ? previous.failedPolls + 1 : 1,
          receivedAtMs: previous.stopKey === stopKey ? previous.receivedAtMs : null,
        }))
      } finally {
        loading = false
        if (foregroundRefresh && !failed) lastForegroundRefreshCompletedAt = Date.now()
        loadingStartedFromForeground = false
        if (controller === requestController) controller = null
        if (!disposed) {
          let delayMs: number
          if (refreshAfterCurrentLoad) {
            refreshAfterCurrentLoad = false
            delayMs = 0
          } else if (failed) {
            catchUpRetries = 0
            delayMs = SHUTTLE_ARRIVAL_REFRESH_INTERVAL_MS
          } else {
            delayMs = nextPollDelayMs()
          }
          scheduleNextLoad(delayMs)
        }
      }
    }

    const refreshWhenVisible = (): void => {
      if (document.visibilityState !== 'visible') return
      if (
        stopSetTimer === null &&
        lastForegroundRefreshCompletedAt !== null &&
        Date.now() - lastForegroundRefreshCompletedAt < FOREGROUND_REFRESH_DEDUPE_MS
      ) return
      if (stopSetTimer) {
        clearTimeout(stopSetTimer)
        stopSetTimer = null
      }
      if (loading) {
        if (!loadingStartedFromForeground) refreshAfterCurrentLoad = true
        return
      }
      if (refreshTimer) clearTimeout(refreshTimer)
      refreshTimer = null
      void load(true, true)
    }

    const shouldDebounce = previousStopKeyRef.current !== null && previousStopKeyRef.current !== stopKey
    previousStopKeyRef.current = stopKey
    document.addEventListener('visibilitychange', refreshWhenVisible)
    document.addEventListener('resume', refreshWhenVisible)
    window.addEventListener('pageshow', refreshWhenVisible)
    window.addEventListener('focus', refreshWhenVisible)
    if (shouldDebounce) {
      stopSetTimer = setTimeout(() => { void load() }, STOP_SET_DEBOUNCE_MS)
    } else {
      void load()
    }
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      document.removeEventListener('resume', refreshWhenVisible)
      window.removeEventListener('pageshow', refreshWhenVisible)
      window.removeEventListener('focus', refreshWhenVisible)
      controller?.abort()
      if (stopSetTimer) clearTimeout(stopSetTimer)
      if (refreshTimer) clearTimeout(refreshTimer)
    }
  }, [getSchedule, hasActiveStops, isOlderSnapshot, loadArrivals, stopKey])

  useEffect(() => {
    if (!active) return
    const clock = setInterval(() => setNowMs(Date.now()), CLOCK_INTERVAL_MS)
    return () => clearInterval(clock)
  }, [active])

  const visibleState: ArrivalRequestState<TSnapshot> = hasActiveStops
    ? state
    : { stopKey: null, status: 'idle', snapshot: null, failedPolls: 0, receivedAtMs: null }

  return {
    status: visibleState.status,
    snapshot: visibleState.snapshot,
    failedPolls: visibleState.failedPolls,
    snapshotReceivedAtMs: visibleState.receivedAtMs,
    nowMs,
  }
}
