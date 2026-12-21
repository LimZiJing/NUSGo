import type { LoadedTransitData, LoadedVenueData } from '../contracts/data'
import type { BusRouteGeometry, TransitNetwork } from '@nusgo/shared/transit/types'
import type { LocationTracker } from '../contracts/location'
import type { ShuttleArrivalClient } from '../contracts/shuttle-arrivals'
import type { ShuttleVehicleClient } from '../contracts/shuttle-vehicles'
import type { PublicBusArrivalClient } from '../contracts/public-bus-arrivals'
import type { JourneyPlanningClient } from '../../infrastructure/pathfinding/client'
import { createJourneyPlanningClient } from '../../infrastructure/pathfinding/client'
import {
  loadTransitNetworkData,
  loadTransitRouteGeometry,
  loadVenueData,
} from '../../infrastructure/data/loaders'
import { loadCommunityWaypoints } from '../../infrastructure/data/community-waypoints'
import {
  createCommunityWaypointSubmissionClient,
  type CommunityWaypointSubmitter,
} from '../../infrastructure/community-waypoint-submission-client'
import { createBrowserLocationTracker } from '../../infrastructure/location/browser'
import { createPublicBusArrivalClient } from '../../infrastructure/lta-datamall/client'
import { createShuttleArrivalClient } from '../../infrastructure/shuttle-arrivals/client'
import { createShuttleVehicleClient } from '../../infrastructure/shuttle-vehicles/client'
import {
  createShuttleServiceHoursClient,
  type ShuttleServiceHoursClient,
} from '../../infrastructure/shuttle-service-hours/client'

export interface AppServices {
  readonly loadTransit: (signal: AbortSignal) => Promise<LoadedTransitData>
  readonly loadTransitGeometry: (
    network: TransitNetwork,
    signal: AbortSignal,
  ) => Promise<BusRouteGeometry>
  readonly loadVenues: (signal: AbortSignal) => Promise<LoadedVenueData>
  readonly loadCommunityWaypoints: typeof loadCommunityWaypoints
  readonly submitCommunityWaypoint: CommunityWaypointSubmitter
  readonly createLocationTracker: () => LocationTracker
  readonly shuttleArrivalClient: ShuttleArrivalClient
  readonly shuttleVehicleClient: ShuttleVehicleClient
  readonly publicBusArrivalClient: PublicBusArrivalClient
  readonly shuttleServiceHoursClient: ShuttleServiceHoursClient
  readonly pathfinder: JourneyPlanningClient
}

export interface CreateAppServicesOptions {
  readonly journeyTestClock: {
    readonly get: () => number | null
  }
  readonly isDevelopment?: boolean
}

/** Creates the browser collaborators; Journey candidates and routed geometry come from Express. */
export function createAppServices(options: CreateAppServicesOptions): AppServices {
  const shuttleArrivalClient = createShuttleArrivalClient()
  const shuttleVehicleClient = createShuttleVehicleClient()
  const publicBusArrivalClient = createPublicBusArrivalClient()
  const shuttleServiceHoursClient = createShuttleServiceHoursClient()
  const isDevelopment = options.isDevelopment ?? import.meta.env.DEV
  const pathfinder = createJourneyPlanningClient({
    getSimulatedDepartureMs: isDevelopment ? options.journeyTestClock.get : () => null,
  })

  return {
    loadTransit: loadTransitNetworkData,
    loadTransitGeometry: loadTransitRouteGeometry,
    loadVenues: loadVenueData,
    loadCommunityWaypoints,
    submitCommunityWaypoint: createCommunityWaypointSubmissionClient(),
    createLocationTracker: createBrowserLocationTracker,
    shuttleArrivalClient,
    shuttleVehicleClient,
    publicBusArrivalClient,
    shuttleServiceHoursClient,
    pathfinder,
  }
}
