// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PersonalWaypoint } from '../../../../domain/waypoints/personal/personal-waypoint'
import { PersonalWaypointList } from './personal-waypoint-list'

function createWaypoint(id: number, name: string, category: string): PersonalWaypoint {
  const suffix = String(id).padStart(12, '0')
  return {
    id: `00000000-0000-4000-8000-${suffix}`,
    name,
    category,
    coordinate: { longitude: 103.78, latitude: 1.29 },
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
  it('shows a waypoint on the map from its row and offers Directions as a separate action', async () => {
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

    await user.click(screen.getByRole('button', { name: 'Directions to Quiet bench, Rest spot' }))
    expect(onDirections).toHaveBeenCalledWith(waypoints[0])
  })

  it('filters saved places by the current search', async () => {
    const user = userEvent.setup()
    const onSearchFilterChange = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing={false}
        onSearchFilterChange={onSearchFilterChange}
        onRemove={() => undefined}
        onMove={() => true}
      />,
    )

    expect(screen.getByRole('region', { name: 'Saved places' })).toBeTruthy()

    const search = screen.getByRole('searchbox', { name: 'Search saved places' })
    await user.type(search, 'design')
    expect(screen.getByText('Design studio')).toBeTruthy()
    expect(screen.queryByText('Quiet bench')).toBeNull()
    expect(onSearchFilterChange).toHaveBeenLastCalledWith(true)

    await user.clear(search)
    expect(onSearchFilterChange).toHaveBeenLastCalledWith(false)
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Quiet benchRest spot',
      'Design studioStudy place',
      'Tea roomRest spot',
    ])
  })

  it('shows only places from a fixed category and disables reordering', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        category="Rest spot"
        canEdit
        editing
        onRemove={() => undefined}
        onMove={onMove}
      />,
    )

    expect(screen.getByRole('region', { name: 'Saved places in Rest spot' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Categories' })).toBeNull()
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Quiet benchRest spot',
      'Tea roomRest spot',
    ])

    const moveUp = screen.getByRole('button', { name: 'Move Quiet bench, Rest spot up' })
    const moveDown = screen.getByRole('button', { name: 'Move Tea room, Rest spot down' })
    expect(moveUp.hasAttribute('disabled')).toBe(true)
    expect(moveDown.hasAttribute('disabled')).toBe(true)
    expect(screen.getByText('Return to All places to reorder saved places.')).toBeTruthy()

    await user.type(screen.getByRole('searchbox', { name: 'Search Rest spot places' }), 'quiet')
    expect(screen.getByText('Quiet bench')).toBeTruthy()
    expect(screen.queryByText('Tea room')).toBeNull()
    expect(screen.getByText('Return to All places to reorder saved places.')).toBeTruthy()
    expect(onMove).not.toHaveBeenCalled()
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
    const moveUp = screen.getByRole('button', { name: 'Move Quiet bench, Rest spot up' })
    const moveDown = screen.getByRole('button', { name: 'Move Quiet bench, Rest spot down' })
    expect(moveUp.hasAttribute('disabled')).toBe(true)
    expect(moveDown.hasAttribute('disabled')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Move Quiet bench, Rest spot down' }))
    expect(onMove).toHaveBeenCalledWith(waypoints[0]?.id, 1)

    await user.click(screen.getByRole('button', { name: 'Remove Design studio, Study place' }))
    expect(onRemove).toHaveBeenCalledWith(waypoints[1].id)
  })

  it('moves a waypoint with the keyboard and keeps focus on the moved row', async () => {
    const user = userEvent.setup()
    render(<StatefulPersonalWaypointList />)

    const moveUp = screen.getByRole('button', { name: 'Move Design studio, Study place up' })
    moveUp.focus()
    await user.keyboard('{Enter}')

    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Design studioStudy place',
      'Quiet benchRest spot',
      'Tea roomRest spot',
    ])
    const movedUp = screen.getByRole('button', { name: 'Move Design studio, Study place up' })
    const movedDown = screen.getByRole('button', { name: 'Move Design studio, Study place down' })
    expect(movedUp.hasAttribute('disabled')).toBe(true)
    expect(document.activeElement).toBe(movedDown)
  })

  it('announces a failed reorder without changing the row', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn(() => false)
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

    await user.click(screen.getByRole('button', { name: 'Move Design studio, Study place up' }))
    expect(onMove).toHaveBeenCalledWith(waypoints[1]?.id, 0)
    expect(onEditAnnouncement).toHaveBeenLastCalledWith(
      'Could not save the new position for Design studio.',
    )
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Quiet benchRest spot',
      'Design studioStudy place',
      'Tea roomRest spot',
    ])
  })

  it('disables move controls at the first and last positions', () => {
    render(
      <PersonalWaypointList
        waypoints={waypoints}
        canEdit
        editing
        onRemove={() => undefined}
        onMove={() => true}
      />,
    )

    expect(screen.getByRole('button', { name: 'Move Quiet bench, Rest spot up' })
      .hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Move Quiet bench, Rest spot down' })
      .hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('button', { name: 'Move Tea room, Rest spot down' })
      .hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Move Tea room, Rest spot up' })
      .hasAttribute('disabled')).toBe(false)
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

    expect(screen.queryByRole('button', { name: /Move .* (up|down)/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit Quiet bench, Rest spot' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove Quiet bench, Rest spot' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Directions to Quiet bench, Rest spot' })).toBeTruthy()
  })

  it('disables reordering while search is active', async () => {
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
    expect(screen.getByRole('button', { name: 'Move Design studio, Study place up' }).hasAttribute('disabled'))
      .toBe(true)
    expect(screen.getByRole('button', { name: 'Move Design studio, Study place down' }).hasAttribute('disabled'))
      .toBe(true)
    expect(screen.getByText('Clear search to reorder or clear all saved places.'))
      .toBeTruthy()
    expect(onMove).not.toHaveBeenCalled()

    await user.clear(screen.getByRole('searchbox', { name: 'Search saved places' }))
    expect(screen.getByRole('button', { name: 'Move Quiet bench, Rest spot down' }).hasAttribute('disabled'))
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
