import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { PersonalWaypoint } from '../../../../domain/waypoints/personal/personal-waypoint'
import { Button } from '../../../../ui/button'
import { SearchField } from '../../../../ui/search-field'
import { filterPersonalWaypoints } from '../data/filter-personal-waypoints'
import { PersonalWaypointListRow } from './personal-waypoint-list-row'

interface PersonalWaypointListProps {
  readonly waypoints: readonly PersonalWaypoint[]
  readonly category?: string
  readonly canEdit: boolean
  readonly editing: boolean
  readonly categoryPicker?: ReactNode
  readonly onFocusWaypoint?: (waypoint: PersonalWaypoint) => void
  readonly onDirections?: (waypoint: PersonalWaypoint) => void
  readonly onSearchFilterChange?: (active: boolean) => void
  readonly onRemove: (waypointId: string) => void
  readonly onMove: (waypointId: string, targetIndex: number) => boolean
  readonly onEditAnnouncement?: (message: string) => void
}

export function PersonalWaypointList({
  waypoints,
  category,
  canEdit,
  editing,
  categoryPicker,
  onFocusWaypoint,
  onDirections,
  onSearchFilterChange,
  onRemove,
  onMove,
  onEditAnnouncement,
}: PersonalWaypointListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const previousEditing = useRef(editing)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const actionRowsRef = useRef(new Map<string, HTMLDivElement>())
  const pendingFocusRef = useRef<{
    readonly waypointId: string
    readonly action: 'move-up' | 'move-down' | 'remove'
  } | null>(null)
  const categoryView = category !== undefined
  const activeCategory = categoryView ? category : ''
  const hasSearchFilter = searchQuery.trim().length > 0
  const visibleWaypoints = useMemo(() => filterPersonalWaypoints(
    waypoints,
    searchQuery,
    activeCategory || null,
  ), [activeCategory, searchQuery, waypoints])
  const editMode = canEdit && editing && waypoints.length > 0
  const canReorder = editMode && waypoints.length > 1 && !hasSearchFilter && !categoryView

  const changeSearchQuery = (query: string): void => {
    setSearchQuery(query)
    onSearchFilterChange?.(query.trim().length > 0)
  }

  useEffect(() => {
    if (previousEditing.current === editing) return
    previousEditing.current = editing
    onEditAnnouncement?.(editing ? 'Edit mode.' : 'List mode.')
  }, [editing, onEditAnnouncement])

  useEffect(() => () => onSearchFilterChange?.(false), [onSearchFilterChange])

  useLayoutEffect(() => {
    const pendingFocus = pendingFocusRef.current
    if (!pendingFocus) return
    pendingFocusRef.current = null

    if (pendingFocus.action === 'remove') {
      searchInputRef.current?.focus()
      return
    }

    const actionRow = actionRowsRef.current.get(pendingFocus.waypointId)
    const selector = pendingFocus.action === 'move-up'
      ? '.personal-waypoint-order-up'
      : '.personal-waypoint-order-down'
    const preferredTarget = actionRow?.querySelector<HTMLButtonElement>(selector)
    const focusTarget = preferredTarget && !preferredTarget.disabled
      ? preferredTarget
      : actionRow?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    focusTarget?.focus()
  })

  const registerActionRowRef = useCallback((waypointId: string, element: HTMLDivElement | null) => {
    if (element) actionRowsRef.current.set(waypointId, element)
    else actionRowsRef.current.delete(waypointId)
  }, [])

  const moveWaypoint = (waypointId: string, index: number, direction: -1 | 1): void => {
    if (!canReorder) return
    const waypoint = visibleWaypoints[index]
    const neighbor = visibleWaypoints[index + direction]
    if (!waypoint || !neighbor) return
    const targetIndex = waypoints.findIndex(({ id }) => id === neighbor.id)
    if (targetIndex < 0) return

    pendingFocusRef.current = {
      waypointId,
      action: direction === -1 ? 'move-up' : 'move-down',
    }
    if (!onMove(waypointId, targetIndex)) {
      pendingFocusRef.current = null
      onEditAnnouncement?.(`Could not save the new position for ${waypoint.name}.`)
      return
    }
    onEditAnnouncement?.(`${waypoint.name} moved to position ${targetIndex + 1} of ${waypoints.length}.`)
  }

  return <section className="personal-waypoint-list" aria-label={categoryView ? `Saved places in ${category}` : 'Saved places'}>
    <div className="personal-waypoint-list-controls">
      <div className="personal-waypoint-list-search">
        <SearchField
          aria-label={categoryView ? `Search ${category} places` : 'Search saved places'}
          placeholder={categoryView ? `Search ${category} places` : 'Search saved places'}
          inputRef={searchInputRef}
          value={searchQuery}
          onChange={(event) => changeSearchQuery(event.target.value)}
        />
      </div>
      {categoryPicker}
    </div>

    {editMode && (hasSearchFilter || categoryView) && (
      <p className="personal-waypoint-list-filter-note">
        {categoryView
          ? 'Return to All places to reorder saved places.'
          : 'Clear search to reorder or clear all saved places.'}
      </p>
    )}

    {visibleWaypoints.length > 0 ? (
      <ul
        className="personal-waypoint-list-rows"
        data-editing={editMode ? 'true' : 'false'}
        tabIndex={0}
        aria-label={categoryView ? `Saved Personal Waypoints in ${category}` : 'Saved Personal Waypoints'}
      >
        {visibleWaypoints.map((waypoint, index) => (
          <PersonalWaypointListRow
            key={waypoint.id}
            waypoint={waypoint}
            editing={editMode}
            moveUpDisabled={!canReorder || index === 0}
            moveDownDisabled={!canReorder || index === visibleWaypoints.length - 1}
            onMoveUp={() => moveWaypoint(waypoint.id, index, -1)}
            onMoveDown={() => moveWaypoint(waypoint.id, index, 1)}
            onRemove={(id: string) => {
              pendingFocusRef.current = { waypointId: id, action: 'remove' }
              onRemove(id)
            }}
            onFocusWaypoint={onFocusWaypoint}
            onDirections={onDirections}
            onActionRowRef={registerActionRowRef}
          />
        ))}
      </ul>
    ) : (
      <div className="personal-waypoint-list-empty">
        <p>No waypoints match this search.</p>
        <Button label="Clear search" onClick={() => changeSearchQuery('')} />
      </div>
    )}
  </section>
}
