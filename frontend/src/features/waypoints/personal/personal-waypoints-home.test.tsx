// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PersonalWaypoint } from '../../../domain/waypoints/personal/personal-waypoint'
import type { PersonalWaypointStoreReadResult } from '../../../domain/waypoints/personal/personal-waypoint-store'
import { PersonalWaypointsHome } from './personal-waypoints-home'

const waypoint: PersonalWaypoint = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Quiet bench',
  category: 'Rest spot',
  coordinate: { longitude: 103.78, latitude: 1.29 },
  markerColor: 'blue',
  markerIcon: 'dot',
  createdAt: '2026-10-26T00:00:00.000Z',
  updatedAt: '2026-10-26T00:00:00.000Z',
}

const readyResult: PersonalWaypointStoreReadResult = {
  kind: 'ready',
  waypoints: [waypoint],
  revision: null,
  rejectedRecords: { count: 0, issues: [] },
}

const noop = () => undefined
const waypointHomeCallbacks = {
  onFocusWaypoint: noop,
  categoryOptions: [],
  hiddenCategories: [],
  draftHiddenCategories: [],
  categoryPickerOpen: false,
  categoryVisibilityStatus: null,
  onSetCategoryVisible: noop,
  onToggleCategoryPicker: noop,
  onClearCategoryVisibilityChanges: noop,
  onCancelCategoryVisibilityChanges: noop,
  onDoneCategoryVisibilityChanges: noop,
}

function StatefulPersonalWaypointsHome() {
  const [readResult, setReadResult] = useState(readyResult)

  return (
    <PersonalWaypointsHome
      {...waypointHomeCallbacks}
      readResult={readResult}
      status={null}
      editing
      onRemove={(waypointId) => setReadResult((current) => {
        if (current.kind !== 'ready') return current
        return {
          ...current,
          waypoints: current.waypoints.filter(({ id }) => id !== waypointId),
        }
      })}
      onMove={() => true}
      onResetUnreadableData={() => undefined}
      onDiscardRejectedRecords={() => undefined}
      categoryOptions={[{ category: 'Rest spot', waypointCount: 1 }]}
      hiddenCategories={[]}
      categoryVisibilityStatus={null}
      onSetCategoryVisible={() => undefined}
    />
  )
}

afterEach(cleanup)

describe('PersonalWaypointsHome', () => {
  it('keeps the panel concise and announces edit mode without visible instructions', async () => {
    const props = {
      ...waypointHomeCallbacks,
      readResult: readyResult,
      status: 'Waypoint order saved.',
      onRemove: () => undefined,
      onMove: () => true,
      onResetUnreadableData: () => undefined,
      onDiscardRejectedRecords: () => undefined,
      categoryOptions: [{ category: 'Rest spot', waypointCount: 1 }],
      hiddenCategories: [],
      categoryVisibilityStatus: null,
      onSetCategoryVisible: () => undefined,
    }
    const view = render(<PersonalWaypointsHome {...props} editing={false} />)

    expect(screen.queryByText('Personal Waypoints are saved in this browser profile.')).toBeNull()
    expect(screen.queryByText('Choose which categories appear on the map.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Add waypoint' })).toBeNull()

    view.rerender(<PersonalWaypointsHome {...props} editing />)
    await waitFor(() => {
      expect(screen.getAllByRole('status')).toHaveLength(1)
      expect(screen.getByRole('status').textContent).toContain('Waypoint order saved.')
      expect(screen.getByText('Edit mode.').className).toContain('visually-hidden')
    })
  })

  it('keeps saved places while opening category visibility controls', async () => {
    const user = userEvent.setup()
    const onSetCategoryVisible = vi.fn()
    const onClearCategoryVisibilityChanges = vi.fn()
    const secondWaypoint = { ...waypoint, id: '00000000-0000-4000-8000-000000000002', name: 'Cafe', category: 'Food & drink' }
    render(
      <PersonalWaypointsHome
        {...waypointHomeCallbacks}
        readResult={{ ...readyResult, waypoints: [waypoint, secondWaypoint] }}
        status={null}
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
        onResetUnreadableData={() => undefined}
        onDiscardRejectedRecords={() => undefined}
        categoryOptions={[
          { category: 'Food & drink', waypointCount: 1 },
          { category: 'Rest spot', waypointCount: 1 },
        ]}
        categoryPickerOpen
        hiddenCategories={['Food & drink']}
        draftHiddenCategories={['Food & drink']}
        categoryVisibilityStatus={null}
        onSetCategoryVisible={onSetCategoryVisible}
        onClearCategoryVisibilityChanges={onClearCategoryVisibilityChanges}
      />,
    )

    expect(screen.getByRole('button', { name: 'Filter categories' })).toBeTruthy()
    expect((screen.getByRole('checkbox', { name: 'Show Food & drink markers' }) as HTMLInputElement).checked).toBe(false)
    expect(screen.getByText('Cafe')).toBeTruthy()
    expect(screen.getByText('Quiet bench')).toBeTruthy()

    await user.click(screen.getByRole('checkbox', { name: 'Show Food & drink markers' }))
    expect(onSetCategoryVisible).toHaveBeenCalledWith('Food & drink', true)
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onClearCategoryVisibilityChanges).toHaveBeenCalledWith(['Food & drink', 'Rest spot'])
  })

  it('shows a place on the map from its flat row and offers Directions separately', async () => {
    const user = userEvent.setup()
    const onFocusWaypoint = vi.fn()
    const onDirectionsWaypoint = vi.fn()
    render(
      <PersonalWaypointsHome
        {...waypointHomeCallbacks}
        readResult={readyResult}
        status={null}
        onFocusWaypoint={onFocusWaypoint}
        onDirectionsWaypoint={onDirectionsWaypoint}
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
        onResetUnreadableData={() => undefined}
        onDiscardRejectedRecords={() => undefined}
        categoryOptions={[{ category: 'Rest spot', waypointCount: 1 }]}
      />,
    )

    expect(screen.getByRole('button', { name: 'Filter categories' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rest spot (1)' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Categories.*shown/ })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'All places 1' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit Quiet bench, Rest spot' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Show Quiet bench, Rest spot on map' }))
    expect(onFocusWaypoint).toHaveBeenCalledWith(waypoint)
    await user.click(screen.getByRole('button', { name: 'Directions to Quiet bench, Rest spot' }))
    expect(onDirectionsWaypoint).toHaveBeenCalledWith(waypoint)
  })

  it('filters saved places with category chips without a category drill-down view', async () => {
    const user = userEvent.setup()
    const secondWaypoint = { ...waypoint, id: '00000000-0000-4000-8000-000000000002', name: 'Cafe', category: 'Food & drink' }
    render(
      <PersonalWaypointsHome
        {...waypointHomeCallbacks}
        readResult={{ ...readyResult, waypoints: [waypoint, secondWaypoint] }}
        status={null}
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
        onResetUnreadableData={() => undefined}
        onDiscardRejectedRecords={() => undefined}
        categoryOptions={[
          { category: 'Food & drink', waypointCount: 1 },
          { category: 'Rest spot', waypointCount: 1 },
        ]}
      />,
    )

    expect(screen.getByRole('region', { name: 'Saved places' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Rest spot (1)' }))
    expect(screen.getByText('Quiet bench')).toBeTruthy()
    expect(screen.queryByText('Cafe')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Back to categories' })).toBeNull()
  })

  it('shows row distances when a distance reference is available', () => {
    render(
      <PersonalWaypointsHome
        {...waypointHomeCallbacks}
        readResult={readyResult}
        status={null}
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
        onResetUnreadableData={() => undefined}
        onDiscardRejectedRecords={() => undefined}
        categoryOptions={[{ category: 'Rest spot', waypointCount: 1 }]}
        distanceReference={{ longitude: 103.78, latitude: 1.30 }}
      />,
    )

    expect(screen.getByText('1.1 km')).toBeTruthy()
  })

  it('restores focus to the page empty state when the last waypoint is removed', async () => {
    const user = userEvent.setup()
    render(<StatefulPersonalWaypointsHome />)

    await user.click(screen.getByRole('button', { name: 'Remove Quiet bench, Rest spot' }))

    const emptyState = screen.getByText('No saved waypoints yet. Add a waypoint to start your list.')
    expect(document.activeElement).toBe(emptyState)
    expect(screen.queryByRole('heading', { name: 'All places 0' })).toBeNull()
  })

  it('requires confirmation before resetting malformed saved data', async () => {
    const user = userEvent.setup()
    const onResetUnreadableData = vi.fn()
    const confirm = vi.fn().mockReturnValue(false)
    const recoveryResult: PersonalWaypointStoreReadResult = {
      kind: 'recovery-required',
      reason: 'malformed-data',
      revision: '{broken' as NonNullable<typeof readyResult.revision>,
    }
    vi.stubGlobal('confirm', confirm)
    render(
      <PersonalWaypointsHome
        {...waypointHomeCallbacks}
        readResult={recoveryResult}
        status={null}
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
        onResetUnreadableData={onResetUnreadableData}
        onDiscardRejectedRecords={() => undefined}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Reset saved waypoint data' }))
    expect(confirm).toHaveBeenCalledWith(
      'Reset the unreadable Personal Waypoints data? This removes only the Personal Waypoints storage key.',
    )
    expect(onResetUnreadableData).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Reset saved waypoint data' }))
    expect(onResetUnreadableData).toHaveBeenCalledOnce()
  })

  it('confirms discarding rejected records while keeping readable waypoints', async () => {
    const user = userEvent.setup()
    const onDiscardRejectedRecords = vi.fn()
    const confirm = vi.fn().mockReturnValue(true)
    vi.stubGlobal('confirm', confirm)
    render(
      <PersonalWaypointsHome
        {...waypointHomeCallbacks}
        readResult={{
          ...readyResult,
          rejectedRecords: { count: 2, issues: [] },
        }}
        status={null}
        editing={false}
        onRemove={() => undefined}
        onMove={() => true}
        onResetUnreadableData={() => undefined}
        onDiscardRejectedRecords={onDiscardRejectedRecords}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Discard unreadable records' }))
    expect(confirm).toHaveBeenCalledWith(
      'Discard 2 unreadable waypoint records and keep the readable Personal Waypoints?',
    )
    expect(onDiscardRejectedRecords).toHaveBeenCalledOnce()
  })
})
