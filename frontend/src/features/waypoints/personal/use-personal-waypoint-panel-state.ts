import { useState } from 'react'

export interface PersonalWaypointPanelReturnTarget<TPage extends string, TDetent extends string> {
  readonly page: TPage
  readonly detent: TDetent
  readonly focusTarget: HTMLElement | null
}

// Keep the selected place with the panel location that opened its details.
export interface PersonalWaypointDetailsSelection<TPage extends string, TDetent extends string> {
  readonly waypointId: string
  readonly returnTarget: PersonalWaypointPanelReturnTarget<TPage, TDetent>
}

export type PersonalWaypointEditReturnPage = 'waypoints' | 'waypoint-details'
export type PersonalWaypointPlacementReturnPage = 'creating' | 'editing-waypoint' | null

/** Screen state owned by the Personal Waypoints feature and wired by app composition. */
export function usePersonalWaypointPanelState<TPage extends string, TDetent extends string>() {
  const [isEditingPersonalWaypoints, setIsEditingPersonalWaypoints] = useState(false)
  const [hasPersonalWaypointSearchFilter, setHasPersonalWaypointSearchFilter] = useState(false)
  const [personalWaypointEditReturnPage, setPersonalWaypointEditReturnPage] =
    useState<PersonalWaypointEditReturnPage>('waypoint-details')
  const [personalWaypointDetails, setPersonalWaypointDetails] =
    useState<PersonalWaypointDetailsSelection<TPage, TDetent> | null>(null)
  const [selectedPersonalWaypointCategory, setSelectedPersonalWaypointCategory] =
    useState<string | null>(null)
  const [placementReturnPage, setPlacementReturnPage] =
    useState<PersonalWaypointPlacementReturnPage>(null)

  return {
    isEditingPersonalWaypoints,
    setIsEditingPersonalWaypoints,
    hasPersonalWaypointSearchFilter,
    setHasPersonalWaypointSearchFilter,
    personalWaypointEditReturnPage,
    setPersonalWaypointEditReturnPage,
    personalWaypointDetails,
    setPersonalWaypointDetails,
    selectedPersonalWaypointCategory,
    setSelectedPersonalWaypointCategory,
    placementReturnPage,
    setPlacementReturnPage,
  }
}
