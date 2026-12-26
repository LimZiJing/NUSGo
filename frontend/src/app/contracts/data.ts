import type { TransitIndex } from '../../domain/transit'
import type {
  TransitNetwork,
  BusRouteGeometry,
} from '@nusgo/shared/transit/types'
import type { BuildingIndex } from '../../domain/venue/building-index'
import type { VenueMap } from '@nusgo/shared/venue/types'

export interface LoadedVenueData {
  readonly venues: VenueMap
  readonly venueCount: number
  /** Supplemental buildings; empty when the catalogue could not be loaded. */
  readonly buildings?: BuildingIndex
}

export interface LoadedTransitData {
  readonly network: TransitNetwork
  /** Null until route geometry is requested on demand. */
  readonly geometry: BusRouteGeometry | null
  readonly index: TransitIndex
}
