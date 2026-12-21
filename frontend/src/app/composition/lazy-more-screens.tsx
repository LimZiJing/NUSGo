import {
  lazy,
  Suspense,
  useLayoutEffect,
  type ComponentProps,
  type ReactNode,
} from 'react'

const MoreMenuChunk = lazy(() => import('../../features/more/more-menu').then((module) => ({ default: module.MoreMenu })))
const SettingsContentChunk = lazy(() => import('../../features/settings/settings-content').then((module) => ({ default: module.SettingsContent })))
const ReleaseNotesChunk = lazy(() => import('../../features/releases/release-notes').then((module) => ({ default: module.ReleaseNotes })))
const PersonalWaypointsHomeChunk = lazy(() => import('../../features/waypoints/personal').then((module) => ({ default: module.PersonalWaypointsHome })))
const PersonalWaypointDetailsChunk = lazy(() => import('../../features/waypoints/personal').then((module) => ({ default: module.PersonalWaypointDetails })))
const PersonalWaypointFormChunk = lazy(() => import('../../features/waypoints/personal').then((module) => ({ default: module.PersonalWaypointForm })))
const PersonalWaypointPlacementChunk = lazy(() => import('../../features/waypoints/personal').then((module) => ({ default: module.PersonalWaypointPlacement })))
const PersonalWaypointListActionsChunk = lazy(() => import('../../features/waypoints/personal').then((module) => ({ default: module.PersonalWaypointListActions })))
const CommunityWaypointSubmissionFormChunk = lazy(() => import('../../features/waypoints/community/submission/form').then((module) => ({ default: module.CommunityWaypointSubmissionForm })))

function ScreenReady({ onReady, children }: { readonly onReady?: () => void; readonly children: ReactNode }) {
  useLayoutEffect(() => {
    onReady?.()
  }, [onReady])
  return <>{children}</>
}

type WithScreenReady<TProps> = TProps & { readonly onReady?: () => void }

export function MoreMenuScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof MoreMenuChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><MoreMenuChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function SettingsContentScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof SettingsContentChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><SettingsContentChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function ReleaseNotesScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof ReleaseNotesChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><ReleaseNotesChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointsHomeScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointsHomeChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><PersonalWaypointsHomeChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointDetailsScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointDetailsChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><PersonalWaypointDetailsChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointFormScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointFormChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><PersonalWaypointFormChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointPlacementScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointPlacementChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><PersonalWaypointPlacementChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function PersonalWaypointListActionsScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof PersonalWaypointListActionsChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><PersonalWaypointListActionsChunk {...props} /></ScreenReady>
    </Suspense>
  )
}

export function CommunityWaypointSubmissionFormScreen({ onReady, ...props }: WithScreenReady<ComponentProps<typeof CommunityWaypointSubmissionFormChunk>>) {
  return (
    <Suspense fallback={null}>
      <ScreenReady onReady={onReady}><CommunityWaypointSubmissionFormChunk {...props} /></ScreenReady>
    </Suspense>
  )
}
