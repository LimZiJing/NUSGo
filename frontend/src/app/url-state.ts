import type { NavigationView } from '../ui/navigation-view'
import { parsePushClickTarget } from '../pwa/push-click'

/** Views addressable in the URL; `more` is the More panel overlay, not a navigation tab. */
export type UrlView = NavigationView | 'more'

/**
 * The shareable part of app state: view plus at most one selected stop, venue or route.
 *
 * Personal waypoints, notes, coordinates and search text are deliberately absent so they can
 * never reach the address bar or browser history.
 */
export interface AppUrlState {
  readonly view: UrlView | null
  readonly stopId: string | null
  readonly venueId: string | null
  readonly routeId: string | null
}

export const EMPTY_APP_URL_STATE: AppUrlState = Object.freeze({
  view: null,
  stopId: null,
  venueId: null,
  routeId: null,
})

const URL_VIEWS: readonly UrlView[] = ['explore', 'stops', 'plan', 'more']
const MAX_ID_LENGTH = 64

function parseId(value: string | null): string | null {
  if (value === null || value.length === 0 || value.length > MAX_ID_LENGTH) return null
  return value
}

/**
 * Reads `view`, `stop`, `venue` and `route` from an untrusted query string. Unknown or invalid
 * values are ignored, matching the handling push links already use.
 */
export function parseAppUrlState(search: string): AppUrlState {
  if (search !== '' && !search.startsWith('?')) return EMPTY_APP_URL_STATE
  let params: URLSearchParams
  try {
    params = new URLSearchParams(search.slice(search.startsWith('?') ? 1 : 0))
  } catch {
    return EMPTY_APP_URL_STATE
  }
  const viewParam = params.get('view')
  return {
    view: viewParam !== null && (URL_VIEWS as readonly string[]).includes(viewParam)
      ? viewParam as UrlView
      : null,
    stopId: parseId(params.get('stop')),
    venueId: parseId(params.get('venue')),
    routeId: parseId(params.get('route')),
  }
}

export function serializeAppUrlState(state: AppUrlState): string {
  const params = new URLSearchParams()
  if (state.view !== null) params.set('view', state.view)
  if (state.stopId !== null) params.set('stop', state.stopId)
  if (state.venueId !== null) params.set('venue', state.venueId)
  if (state.routeId !== null) params.set('route', state.routeId)
  const query = params.toString()
  return query === '' ? '' : `?${query}`
}

/**
 * True when the next state only clears or corrects the current entry (same view, no selection
 * added or changed), so the history entry should be replaced instead of pushed.
 */
export function isAppUrlStateCorrection(previous: AppUrlState, next: AppUrlState): boolean {
  const selectionChanged =
    (next.stopId !== null && next.stopId !== previous.stopId) ||
    (next.venueId !== null && next.venueId !== previous.venueId) ||
    (next.routeId !== null && next.routeId !== previous.routeId)
  return next.view === previous.view && !selectionChanged
}

/**
 * Reads the launch URL for in-app state restoration. A push link (`?stop=` or `?view=stops`) is
 * owned by `scheduleLaunchPushClick`, which opens it and clears the query, so it is not restored
 * a second time here.
 */
export function readLaunchAppUrlState(search: string): AppUrlState {
  if (parsePushClickTarget(search) !== null) return EMPTY_APP_URL_STATE
  return parseAppUrlState(search)
}
