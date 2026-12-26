import { IconButton } from './button'
import { CompassIcon, MinusIcon, PlusIcon } from './icons'

export interface MapNavigationControlProps {
  readonly onZoomIn: () => void
  readonly onZoomOut: () => void
  readonly onResetNorth: () => void
}

/** Floating map zoom and north-reset controls, styled from the shared IconButton primitive. */
export function MapNavigationControl({
  onZoomIn,
  onZoomOut,
  onResetNorth,
}: MapNavigationControlProps) {
  return (
    <div className="map-navigation-control" role="group" aria-label="Map navigation">
      <IconButton
        className="map-navigation-control-button"
        size="lg"
        label="Zoom in"
        title="Zoom in"
        icon={<PlusIcon />}
        onClick={onZoomIn}
      />
      <IconButton
        className="map-navigation-control-button"
        size="lg"
        label="Zoom out"
        title="Zoom out"
        icon={<MinusIcon />}
        onClick={onZoomOut}
      />
      <IconButton
        className="map-navigation-control-button"
        size="lg"
        label="Reset north"
        title="Reset north"
        icon={<CompassIcon />}
        onClick={onResetNorth}
      />
    </div>
  )
}
