import { useState } from 'react'
import type { CommunityWaypoint } from '@nusgo/shared/waypoints/community'
import type { WaypointCoordinate } from '@nusgo/shared/waypoints/waypoint'
import { DEFAULT_PERSONAL_WAYPOINT_COORDINATE } from '../../../../domain/waypoints/personal/personal-waypoint'

export type CommunitySubmissionLocationStatus = 'locating' | 'ready' | 'required'
export type CommunitySubmissionReturnPage = 'menu' | 'explore'

/** Submission flow state owned by the Community Waypoint feature and wired by app composition. */
export function useCommunitySubmissionState() {
  const [communitySubmissionWaypoint, setCommunitySubmissionWaypoint] =
    useState<CommunityWaypoint | null>(null)
  const [communitySubmissionCoordinate, setCommunitySubmissionCoordinate] =
    useState<WaypointCoordinate>(DEFAULT_PERSONAL_WAYPOINT_COORDINATE)
  const [communitySubmissionLocationStatus, setCommunitySubmissionLocationStatus] =
    useState<CommunitySubmissionLocationStatus>('required')
  const [communitySubmissionLocationAccuracy, setCommunitySubmissionLocationAccuracy] =
    useState<number | null>(null)
  const [communitySubmissionReturnPage, setCommunitySubmissionReturnPage] =
    useState<CommunitySubmissionReturnPage>('menu')
  const [isCommunitySubmissionPending, setIsCommunitySubmissionPending] = useState(false)

  return {
    communitySubmissionWaypoint,
    setCommunitySubmissionWaypoint,
    communitySubmissionCoordinate,
    setCommunitySubmissionCoordinate,
    communitySubmissionLocationStatus,
    setCommunitySubmissionLocationStatus,
    communitySubmissionLocationAccuracy,
    setCommunitySubmissionLocationAccuracy,
    communitySubmissionReturnPage,
    setCommunitySubmissionReturnPage,
    isCommunitySubmissionPending,
    setIsCommunitySubmissionPending,
  }
}
