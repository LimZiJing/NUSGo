import { DownloadIcon } from '../../../ui/icons'

interface WaypointsSectionProps {
  readonly communityWaypointDownloadUrl: string
}

export function WaypointsSection({ communityWaypointDownloadUrl }: WaypointsSectionProps) {
  return (
    <div className="settings-about">
      <section className="settings-about-group" aria-labelledby="settings-waypoints-community-heading">
        <h3 id="settings-waypoints-community-heading" className="settings-about-group-title">
          Community waypoints
        </h3>
        <div className="settings-about-card">
          <a
            className="settings-about-row settings-waypoints-download-row settings-waypoints-download-link"
            href={communityWaypointDownloadUrl}
            download="community-waypoints.geojson"
            aria-label="Download approved community waypoints"
          >
            <span className="menu-icon-tile settings-waypoints-download-icon" aria-hidden="true">
              <DownloadIcon size={18} />
            </span>
            <span className="settings-waypoints-download-label">Download approved community waypoints</span>
            <span className="settings-waypoints-download-format" aria-hidden="true">GeoJSON</span>
          </a>
        </div>
      </section>
    </div>
  )
}
