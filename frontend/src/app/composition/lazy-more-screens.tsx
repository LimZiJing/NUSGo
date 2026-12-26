import {
  lazy,
  Suspense,
  useLayoutEffect,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { SkeletonRows } from '../../ui/skeleton'
import {
  loadCommunitySubmission,
  loadMoreMenu,
  loadPersonalWaypoints,
  loadReleaseNotes,
  loadSettingsContent,
} from './lazy-more-loaders'

const MoreMenuChunk = lazy(loadMoreMenu)
const SettingsContentChunk = lazy(loadSettingsContent)
const ReleaseNotesChunk = lazy(loadReleaseNotes)
const PersonalWaypointsHomeChunk = lazy(() => loadPersonalWaypoints().then((module) => ({ default: module.PersonalWaypointsHome })))
const PersonalWaypointDetailsChunk = lazy(() => loadPersonalWaypoints().then((module) => ({ default: module.PersonalWaypointDetails })))
const PersonalWaypointFormChunk = lazy(() => loadPersonalWaypoints().then((module) => ({ default: module.PersonalWaypointForm })))
const PersonalWaypointPlacementChunk = lazy(() => loadPersonalWaypoints().then((module) => ({ default: module.PersonalWaypointPlacement })))
const PersonalWaypointListActionsChunk = lazy(() => loadPersonalWaypoints().then((module) => ({ default: module.PersonalWaypointListActions })))
const CommunityWaypointSubmissionFormChunk = lazy(loadCommunitySubmission)

function LazyScreenFallback() {
  return (
    <div className="lazy-screen-fallback" aria-busy="true">
      <span className="visually-hidden">Loading</span>
      <SkeletonRows variant="result" count={4} />
    </div>
  )
}

function ScreenReady({ onReady, children }: { readonly onReady?: () => void; readonly children: ReactNode }) {
  useLayoutEffect(() => {
    onReady?.()
  }, [onReady])
  return <>{children}</>
}

type WithScreenReady<TProps> = TProps & { readonly onReady?: () => void }

export function MoreMenuScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof MoreMenuChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><MoreMenuChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function SettingsContentScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof SettingsContentChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><SettingsContentChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function ReleaseNotesScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof ReleaseNotesChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><ReleaseNotesChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointsHomeScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointsHomeChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><PersonalWaypointsHomeChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointDetailsScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointDetailsChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><PersonalWaypointDetailsChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointFormScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointFormChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><PersonalWaypointFormChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointPlacementScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointPlacementChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><PersonalWaypointPlacementChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointListActionsScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointListActionsChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><PersonalWaypointListActionsChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function CommunityWaypointSubmissionFormScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof CommunityWaypointSubmissionFormChunk>>) {
  return (
    <Suspense fallback={<LazyScreenFallback />}>
      <ScreenReady onReady={onReady}><CommunityWaypointSubmissionFormChunk {...props} /></ScreenReady>
    </Suspense>
  )
}
