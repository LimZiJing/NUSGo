/** Dynamic import loaders for the lazy More screens and their prefetch entry point. */
export const loadMoreMenu = () => import('../../features/more/more-menu').then((module) => ({ default: module.MoreMenu }))
export const loadSettingsContent = () => import('../../features/settings/settings-content').then((module) => ({ default: module.SettingsContent }))
export const loadReleaseNotes = () => import('../../features/releases/release-notes').then((module) => ({ default: module.ReleaseNotes }))
export const loadPersonalWaypoints = () => import('../../features/waypoints/personal')
export const loadCommunitySubmission = () => import('../../features/waypoints/community/submission/form')
  .then((module) => ({ default: module.CommunityWaypointSubmissionForm }))

/**
 * Warms every More screen chunk after the app has painted (or when More opens), so the first
 * visit to a submenu does not show a panel header and then pop its body in. The chunks stay
 * out of the initial bundle; this only moves their download off the click.
 */
export function prefetchMoreScreens(): void {
  void Promise.allSettled([
    loadMoreMenu(),
    loadSettingsContent(),
    loadReleaseNotes(),
    loadPersonalWaypoints(),
    loadCommunitySubmission(),
  ])
}
