import { useMemo, useState } from 'react'
import type { TripEndpoint } from '../../../domain/trip/types'
import { createPersonalWaypointTripEndpoint } from '../../../domain/trip/personal-waypoint-endpoints'
import { getPersonalWaypointCategoryOptions } from '../../../domain/waypoints/personal/personal-waypoint-category-visibility'
import type { PersonalWaypoint } from '../../../domain/waypoints/personal/personal-waypoint'
import { Button } from '../../../ui/button'
import { Chip } from '../../../ui/chip'
import { BookmarkIcon, ChevronRightIcon, MapPinIcon } from '../../../ui/icons'
import { getPlaceTone } from '../../../ui/place-tone'

interface PlanSavedPlacesProps {
  readonly waypoints: readonly PersonalWaypoint[]
  readonly onSelectDestination: (endpoint: TripEndpoint) => void
}

export function PlanSavedPlaces({ waypoints, onSelectDestination }: PlanSavedPlacesProps) {
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)
  const items = useMemo(
    () => waypoints.flatMap((waypoint) => {
      const endpoint = createPersonalWaypointTripEndpoint(waypoint)
      return endpoint ? [{ waypoint, endpoint }] : []
    }),
    [waypoints],
  )
  const categoryOptions = useMemo(
    () => getPersonalWaypointCategoryOptions(items.map(({ waypoint }) => waypoint)),
    [items],
  )
  const activeCategory = categoryFilter !== null &&
    categoryOptions.some(({ category }) => category === categoryFilter)
    ? categoryFilter
    : null
  const visibleItems = activeCategory === null
    ? items
    : items.filter(({ waypoint }) => waypoint.category === activeCategory)

  if (items.length === 0) return null

  return (
    <section className="plan-saved" aria-label="Saved places">
      <header className="plan-saved-header">
        <h3 className="plan-saved-heading">
          <BookmarkIcon />
          <span>Saved</span>
        </h3>
        {categoryOptions.length > 1 && (
          <div className="plan-saved-chips" role="group" aria-label="Filter saved places by category">
            <Chip
              label="All"
              className="plan-saved-chip"
              pressed={activeCategory === null}
              onClick={() => setCategoryFilter(null)}
            />
            {categoryOptions.map(({ category }) => (
              <Chip
                key={category}
                label={category}
                className="plan-saved-chip"
                leading={<span className="plan-saved-chip-dot" data-place-tone={getPlaceTone(category)} aria-hidden="true" />}
                pressed={activeCategory === category}
                onClick={() => setCategoryFilter(activeCategory === category ? null : category)}
              />
            ))}
          </div>
        )}
      </header>
      <div className="plan-saved-card">
        {visibleItems.map(({ waypoint, endpoint }) => {
          const tone = getPlaceTone(waypoint.category)
          return (
            <Button
              key={waypoint.id}
              type="button"
              className="plan-saved-row"
              ariaLabel={`Set destination to ${waypoint.name}, ${waypoint.category}`}
              onClick={() => onSelectDestination(endpoint)}
            >
              <span className="plan-saved-pin" data-place-tone={tone} aria-hidden="true">
                <MapPinIcon />
              </span>
              <strong className="plan-saved-name">{waypoint.name}</strong>
              <span className="plan-saved-tag" data-place-tone={tone}>
                <span className="plan-saved-dot" aria-hidden="true" />
                <span>{waypoint.category}</span>
              </span>
              <ChevronRightIcon className="plan-saved-chevron" />
            </Button>
          )
        })}
      </div>
    </section>
  )
}
