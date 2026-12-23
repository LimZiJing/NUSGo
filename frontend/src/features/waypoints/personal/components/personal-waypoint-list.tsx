import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { PersonalWaypoint } from '../../../../domain/waypoints/personal/personal-waypoint'
import { Button } from '../../../../ui/button'
import { EditableList, type EditableListItem } from '../../../../ui/editable-list'
import { MapPinIcon, NavigationIcon } from '../../../../ui/icons'
import { SearchField } from '../../../../ui/search-field'
import { filterPersonalWaypoints } from '../data/filter-personal-waypoints'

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
  const pendingRemoveFocusRef = useRef(false)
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
    if (!pendingRemoveFocusRef.current) return
    pendingRemoveFocusRef.current = false
    searchInputRef.current?.focus()
  })

  const reorderWaypoint = (waypointId: string, targetIndex: number): boolean => {
    if (!canReorder) return false
    return onMove(waypointId, targetIndex)
  }

  const removeWaypoint = (waypointId: string): void => {
    pendingRemoveFocusRef.current = true
    onRemove(waypointId)
  }

  const items: EditableListItem[] = visibleWaypoints.map((waypoint) => {
    const label = `${waypoint.name}, ${waypoint.category}`
    return {
      id: waypoint.id,
      title: waypoint.name,
      subtitle: waypoint.category,
      leading: <span className="personal-waypoint-pin"><MapPinIcon /></span>,
      className: 'personal-waypoint-row',
      onSelect: onFocusWaypoint ? () => onFocusWaypoint(waypoint) : undefined,
      selectLabel: `Show ${label} on map`,
      trailing: onDirections ? (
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
      ) : undefined,
      reorderLabel: `Reorder ${label}`,
      removeLabel: `Remove ${label}`,
    }
  })

  return <section className="personal-waypoint-list" aria-label={categoryView ? `Saved places in ${category}` : 'Saved places'}>
    <div className="personal-waypoint-list-controls">
      <div className="personal-waypoint-list-search">
        <SearchField
          aria-label={categoryView ? `Search ${category} places` : 'Search saved places'}
          placeholder={categoryView ? `Search ${category} places` : 'Search saved places'}
          inputRef={searchInputRef}
          value={searchQuery}
          onClear={() => changeSearchQuery('')}
          onChange={(event) => changeSearchQuery(event.target.value)}
        />
      </div>
      {categoryPicker}
    </div>

    {editMode && (hasSearchFilter || categoryView) && (
      <p className="personal-waypoint-list-filter-note">
        {categoryView
          ? 'Return to All places to reorder.'
          : 'Clear search to reorder.'}
      </p>
    )}

    {visibleWaypoints.length > 0 ? (
      <EditableList
        className="personal-waypoint-list-rows"
        ariaLabel={categoryView ? `Saved Personal Waypoints in ${category}` : 'Saved Personal Waypoints'}
        listTabIndex={0}
        editing={editMode}
        canReorder={canReorder}
        items={items}
        onReorder={reorderWaypoint}
        onRemove={removeWaypoint}
        onAnnounce={onEditAnnouncement}
      />
    ) : (
      <div className="personal-waypoint-list-empty">
        <p>No waypoints match this search.</p>
      </div>
    )}
  </section>
}
