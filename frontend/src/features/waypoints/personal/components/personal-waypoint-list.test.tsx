// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PersonalWaypoint } from '../../../../domain/waypoints/personal/personal-waypoint'
import type { PersonalWaypointCategoryOption } from '../../../../domain/waypoints/personal/personal-waypoint-category-visibility'
import { PersonalWaypointList } from './personal-waypoint-list'

function createWaypoint(
  id: number,
  name: string,
  category: string,
  coordinate: { longitude: number; latitude: number } = { longitude: 103.78, latitude: 1.29 },
): PersonalWaypoint {
  const suffix = String(id).padStart(12, '0')
  return {
    id: `00000000-0000-4000-8000-${suffix}`,
    name,
    category,
    coordinate,
    markerColor: 'blue',
    markerIcon: 'dot',
    createdAt: '2026-10-26T00:00:00.000Z',
    updatedAt: '2026-10-26T00:00:00.000Z',
  }
}

const waypoints = [
  createWaypoint(1, 'Quiet bench', 'Rest spot'),
  createWaypoint(2, 'Design studio', 'Study place'),
  createWaypoint(3, 'Tea room', 'Rest spot'),
]

const categoryOptions: readonly PersonalWaypointCategoryOption[] = [
  { category: 'Rest spot', waypointCount: 2 },
  { category: 'Study place', waypointCount: 1 },
]

function StatefulPersonalWaypointList() {
  const [savedWaypoints, setSavedWaypoints] = useState(waypoints)

  return (
    <PersonalWaypointList
      waypoints={savedWaypoints}
      canEdit
      editing
      onRemove={(waypointId) => setSavedWaypoints((current) => (
        current.filter((waypoint) => waypoint.id !== waypointId)
      ))}
      onMove={(waypointId, targetIndex) => {
        setSavedWaypoints((current) => {
          const from = current.findIndex((waypoint) => waypoint.id === waypointId)
          if (from < 0 || targetIndex < 0 || targetIndex >= current.length) return current
          const next = [...current]
          const [movedWaypoint] = next.splice(from, 1)
          if (!movedWaypoint) return current
          next.splice(targetIndex, 0, movedWaypoint)
          return next
        })
        return true
      }}
    />
  )
}

afterEach(cleanup)

describe('PersonalWaypointList', () => {
  it('shows a waypoint on the map from its row and offers Directions as a separate icon action', async () => {
    const user = userEvent.setup()
    const onFocusWaypoint = vi.fn()
    const onDirections = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing={false}
        onFocusWaypoint={onFocusWaypoint}
        onDirections={onDirections}
        onRemove={() => undefined}
        onMove={() => true}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Show Quiet bench, Rest spot on map' }))
    expect(onFocusWaypoint).toHaveBeenCalledWith(waypoints[0])

    const directions = screen.getByRole('button', { name: 'Directions to Quiet bench, Rest spot' })
    expect(directions.textContent).toBe('')
    expect(directions.getAttribute('title')).toBe('Directions')
    await user.click(directions)
    expect(onDirections).toHaveBeenCalledWith(waypoints[0])
  })

  it('filters saved places by the current search', async () => {
    const user = userEvent.setup()
    const onListFilterChange = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing={false}
        onListFilterChange={onListFilterChange}
        onRemove={() => undefined}
        onMove={() => true}
      />,
    )

    expect(screen.getByRole('region', { name: 'Saved places' })).toBeTruthy()
    expect(screen.getByRole('searchbox', { name: 'Search saved places' }).getAttribute('placeholder')).toBe('Search...')

    const search = screen.getByRole('searchbox', { name: 'Search saved places' })
    await user.type(search, 'design')
    expect(screen.getByText('Design studio')).toBeTruthy()
    expect(screen.queryByText('Quiet bench')).toBeNull()
    expect(onListFilterChange).toHaveBeenLastCalledWith(true)

    await user.clear(search)
    expect(onListFilterChange).toHaveBeenLastCalledWith(false)
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Quiet benchRest spot',
      'Design studioStudy place',
      'Tea roomRest spot',
    ])
  })

  it('filters rows with inline category chips and disables reordering until All is selected', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    const onListFilterChange = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        categoryOptions={categoryOptions}
        canEdit
        editing
        onListFilterChange={onListFilterChange}
        onRemove={() => undefined}
        onMove={onMove}
      />,
    )

    const chipGroup = screen.getByRole('group', { name: 'Filter by category' })
    expect(chipGroup).toBeTruthy()
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Rest spot (2)' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Study place (1)' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Rest spot (2)' }))
    expect(screen.getByRole('button', { name: 'Rest spot (2)' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Quiet benchRest spot',
      'Tea roomRest spot',
    ])
    expect(screen.getByRole('button', { name: 'Reorder Quiet bench, Rest spot' }).hasAttribute('disabled'))
      .toBe(true)
    expect(screen.getByText('Select All to reorder.')).toBeTruthy()
    expect(onListFilterChange).toHaveBeenLastCalledWith(true)
    expect(onMove).not.toHaveBeenCalled()

    await user.type(screen.getByRole('searchbox', { name: 'Search saved places' }), 'quiet')
    expect(screen.getByText('Quiet bench')).toBeTruthy()
    expect(screen.getByText('Clear search and filters to reorder.')).toBeTruthy()
    expect(onMove).not.toHaveBeenCalled()

    await user.clear(screen.getByRole('searchbox', { name: 'Search saved places' }))
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(onListFilterChange).toHaveBeenLastCalledWith(false)
    expect(screen.getByRole('button', { name: 'Reorder Quiet bench, Rest spot' }).hasAttribute('disabled'))
      .toBe(false)
  })

  it('adds a category dot and distance to row metadata when a distance reference exists', () => {
    const nearWaypoint = createWaypoint(4, 'Near cafe', 'Study place', { longitude: 103.78, latitude: 1.30 })
    render(
      <PersonalWaypointList
        waypoints={[nearWaypoint]}
        distanceReference={{ longitude: 103.78, latitude: 1.29 }}
        canEdit
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
      />,
    )

    const meta = document.querySelector('.personal-waypoint-meta')
    expect(meta).toBeTruthy()
    expect(meta?.textContent).toBe('Study place•1.1 km')
  })

  it('announces edit mode and exposes labelled reorder and remove controls', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    const onRemove = vi.fn()
    const onEditAnnouncement = vi.fn()
    const view = render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing={false}
        onRemove={onRemove}
        onMove={onMove}
        onEditAnnouncement={onEditAnnouncement}
      />,
    )

    view.rerender(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing
        onRemove={onRemove}
        onMove={onMove}
        onEditAnnouncement={onEditAnnouncement}
      />,
    )

    expect(onEditAnnouncement).toHaveBeenCalledWith('Edit mode.')
    expect(screen.getByRole('button', { name: 'Reorder Quiet bench, Rest spot' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Move .* (up|down)/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Remove Design studio, Study place' }))
    expect(onRemove).toHaveBeenCalledWith(waypoints[1].id)
  })

  it('supports keyboard start, movement, drop, and focus restoration', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn(() => true)
    const onEditAnnouncement = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing
        onRemove={() => undefined}
        onMove={onMove}
        onEditAnnouncement={onEditAnnouncement}
      />,
    )

    const handle = screen.getByRole('button', { name: 'Reorder Design studio, Study place' })
    expect(handle.getAttribute('aria-describedby')).toBeTruthy()
    expect(screen.getByText(/Press Space or Enter to start reordering/)).toBeTruthy()

    handle.focus()
    await user.keyboard('{Space}')
    expect(onEditAnnouncement).toHaveBeenLastCalledWith(
      'Picked up Design studio, position 2 of 3. Use the arrow keys to move it. Press Enter or Space to save, or Escape to cancel.',
    )

    await user.keyboard('{ArrowUp}')
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Design studioStudy place',
      'Quiet benchRest spot',
      'Tea roomRest spot',
    ])
    expect(onMove).not.toHaveBeenCalled()

    await user.keyboard('{Enter}')
    expect(onMove).toHaveBeenCalledOnce()
    expect(onMove).toHaveBeenCalledWith(waypoints[1]?.id, 0)
    expect(onEditAnnouncement).toHaveBeenLastCalledWith('Design studio moved to position 1 of 3.')
    expect(document.activeElement).toBe(handle)
  })

  it('cancels keyboard reordering and skips writes for a no-op', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn(() => true)
    const onEditAnnouncement = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing
        onRemove={() => undefined}
        onMove={onMove}
        onEditAnnouncement={onEditAnnouncement}
      />,
    )

    const handle = screen.getByRole('button', { name: 'Reorder Quiet bench, Rest spot' })
    handle.focus()
    await user.keyboard('{Space}')
    await user.keyboard('{Escape}')
    expect(onMove).not.toHaveBeenCalled()
    expect(onEditAnnouncement).toHaveBeenLastCalledWith('Reordering Quiet bench canceled.')

    await user.keyboard('{Space}')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('{ArrowUp}')
    await user.keyboard('{Enter}')
    expect(onMove).not.toHaveBeenCalled()
    expect(onEditAnnouncement).toHaveBeenLastCalledWith('Quiet bench remains at position 1 of 3.')
  })

  it('keeps row management controls hidden outside edit mode', () => {
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing={false}
        onFocusWaypoint={() => undefined}
        onDirections={() => undefined}
        onRemove={() => undefined}
        onMove={() => true}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Edit Quiet bench, Rest spot' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove Quiet bench, Rest spot' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reorder Quiet bench, Rest spot' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Directions to Quiet bench, Rest spot' })).toBeTruthy()
  })

  it('disables reordering while search is active with a short note', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing
        onRemove={() => undefined}
        onMove={onMove}
      />,
    )

    await user.type(screen.getByRole('searchbox', { name: 'Search saved places' }), 'design')
    expect(screen.getByRole('button', { name: 'Reorder Design studio, Study place' }).hasAttribute('disabled'))
      .toBe(true)
    expect(screen.getByText('Clear search to reorder.')).toBeTruthy()
    expect(onMove).not.toHaveBeenCalled()

    await user.clear(screen.getByRole('searchbox', { name: 'Search saved places' }))
    expect(screen.getByRole('button', { name: 'Reorder Quiet bench, Rest spot' }).hasAttribute('disabled'))
      .toBe(false)
  })

  it('restores focus to search after removal', async () => {
    const user = userEvent.setup()
    render(<StatefulPersonalWaypointList />)

    await user.click(screen.getByRole('button', { name: 'Remove Design studio, Study place' }))
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search saved places' }))

    await user.click(screen.getByRole('button', { name: 'Remove Quiet bench, Rest spot' }))
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search saved places' }))
  })
})
