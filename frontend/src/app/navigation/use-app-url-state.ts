import { useEffect, useRef } from 'react'
import {
  isAppUrlStateCorrection,
  parseAppUrlState,
  serializeAppUrlState,
  type AppUrlState,
  type UrlView,
} from '../url-state'

export interface UseAppUrlStateSyncOptions {
  /** Null when the default Stops view is showing, so a shared link omits the parameter. */
  readonly view: UrlView | null
  readonly stopId: string | null
  readonly venueId: string | null
  readonly routeId: string | null
  /** Applies a state read from the URL on browser back/forward. */
  readonly onPopState: (state: AppUrlState) => void
}

/**
 * Mirrors view and selection into the query string and restores them on popstate.
 *
 * Writes stay off until the first user action so startup restoration, data loads, and the
 * cleared launch push link never rewrite the address bar on their own. A user-initiated change
 * pushes a history entry so Back steps in-app; clearing or correcting the current entry replaces
 * it instead.
 */
export function useAppUrlStateSync({
  view,
  stopId,
  venueId,
  routeId,
  onPopState,
}: UseAppUrlStateSyncOptions): void {
  const enabledRef = useRef(false)
  const onPopStateRef = useRef(onPopState)
  useEffect(() => {
    onPopStateRef.current = onPopState
  }, [onPopState])

  useEffect(() => {
    const enable = (): void => {
      enabledRef.current = true
    }
    window.addEventListener('pointerdown', enable, true)
    window.addEventListener('keydown', enable, true)
    return () => {
      window.removeEventListener('pointerdown', enable, true)
      window.removeEventListener('keydown', enable, true)
    }
  }, [])

  useEffect(() => {
    const handlePopState = (): void => {
      enabledRef.current = true
      onPopStateRef.current(parseAppUrlState(window.location.search))
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!enabledRef.current) return
    const next: AppUrlState = { view, stopId, venueId, routeId }
    const nextSearch = serializeAppUrlState(next)
    const currentSearch = window.location.search
    if (nextSearch === currentSearch) return
    const url = `${window.location.pathname}${nextSearch}${window.location.hash}`
    if (nextSearch === '' || isAppUrlStateCorrection(parseAppUrlState(currentSearch), next)) {
      window.history.replaceState(null, '', url)
    } else {
      window.history.pushState(null, '', url)
    }
  }, [routeId, stopId, venueId, view])
}
