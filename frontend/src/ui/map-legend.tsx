import type { CSSProperties } from 'react'

export interface MapLegendProps {
  /** Shows the bus-stop rows only while an Explore route is selected. */
  readonly hasSelectedRoute: boolean
  /** Shows the trip endpoint rows only while a planned Journey exists. */
  readonly hasJourney: boolean
  readonly selectedRouteColor: string
}

export function MapLegend({
  hasSelectedRoute,
  hasJourney,
  selectedRouteColor,
}: MapLegendProps) {
  return (
    <aside
      className="map-legend"
      aria-label="Map legend"
      style={{ '--bus-stop-selected-color': selectedRouteColor } as CSSProperties}
    >
      <div><span className="legend-marker venue-marker" /> Venues</div>
      <div><span className="legend-marker community-waypoint-legend-marker" /> Community Waypoints</div>
      {hasSelectedRoute && (
        <>
          <div className="bus-stop-legend-item">
            <span className="bus-stop-legend-marker bus-stop-legend-marker-selected" aria-hidden="true" />
            On selected route
          </div>
          <div className="bus-stop-legend-item">
            <span className="bus-stop-legend-marker bus-stop-legend-marker-other" aria-hidden="true" />
            Other bus stop
          </div>
        </>
      )}
      {hasJourney && (
        <>
          <div><span className="legend-marker origin-marker" /> Origin</div>
          <div><span className="legend-marker destination-marker" /> Destination</div>
        </>
      )}
    </aside>
  )
}
