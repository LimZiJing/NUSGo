import { useCallback } from 'react'
import type { Ref } from 'react'
import type { PersonalWaypoint } from '../../../../domain/waypoints/personal/personal-waypoint'
import { IconButton, Button } from '../../../../ui/button'
import { SavedListRow } from '../../../../ui/saved-list-row'
import { ChevronDownIcon, CloseIcon, MapPinIcon, NavigationIcon } from '../../../../ui/icons'

interface PersonalWaypointListRowProps {
  readonly waypoint: PersonalWaypoint
  readonly editing: boolean
  readonly moveUpDisabled: boolean
  readonly moveDownDisabled: boolean
  readonly onMoveUp: () => void
  readonly onMoveDown: () => void
  readonly onRemove: (waypointId: string) => void
  readonly onFocusWaypoint?: (waypoint: PersonalWaypoint) => void
  readonly onDirections?: (waypoint: PersonalWaypoint) => void
  readonly onActionRowRef?: (waypointId: string, element: HTMLDivElement | null) => void
  readonly rowRef?: Ref<HTMLLIElement>
}

export function PersonalWaypointListRow({
  waypoint,
  editing,
  moveUpDisabled,
  moveDownDisabled,
  onMoveUp,
  onMoveDown,
  onRemove,
  onFocusWaypoint,
  onDirections,
  onActionRowRef,
  rowRef,
}: PersonalWaypointListRowProps) {
  const label = `${waypoint.name}, ${waypoint.category}`
  const setActionRowRef = useCallback((element: HTMLDivElement | null): void => {
    onActionRowRef?.(waypoint.id, element)
  }, [onActionRowRef, waypoint.id])

  return (
    <SavedListRow
      rowRef={rowRef}
      className="personal-waypoint-row"
      density="compact"
      leading={<span className="personal-waypoint-pin"><MapPinIcon /></span>}
      title={waypoint.name}
      subtitle={waypoint.category}
      onSelect={onFocusWaypoint ? () => onFocusWaypoint(waypoint) : undefined}
      selectLabel={`Show ${label} on map`}
      trailing={editing ? (
        <div className="personal-waypoint-row-actions" ref={setActionRowRef}>
          <IconButton
            className="personal-waypoint-order-up"
            label={`Move ${label} up`}
            icon={<ChevronDownIcon />}
            disabled={moveUpDisabled}
            onClick={onMoveUp}
          />
          <IconButton
            className="personal-waypoint-order-down"
            label={`Move ${label} down`}
            icon={<ChevronDownIcon />}
            disabled={moveDownDisabled}
            onClick={onMoveDown}
          />
          <IconButton
            className="personal-waypoint-remove"
            label={`Remove ${label}`}
            icon={<CloseIcon />}
            onClick={() => onRemove(waypoint.id)}
          />
        </div>
      ) : onDirections ? (
        <div className="personal-waypoint-row-actions">
          <Button
            className="personal-waypoint-directions"
            label="Directions"
            ariaLabel={`Directions to ${label}`}
            icon={<NavigationIcon />}
            variant="ghost"
            onClick={() => onDirections(waypoint)}
          />
        </div>
      ) : undefined}
    />
  )
}
