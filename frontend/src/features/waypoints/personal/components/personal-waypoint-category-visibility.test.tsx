// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PersonalWaypointCategoryOption } from '../../../../domain/waypoints/personal/personal-waypoint-category-visibility'
import { PersonalWaypointCategoryVisibility } from './personal-waypoint-category-visibility'

const categories: readonly PersonalWaypointCategoryOption[] = [
  { category: 'Food & drink', waypointCount: 2 },
  { category: 'Rest spot', waypointCount: 1 },
  { category: 'Study', waypointCount: 3 },
]

afterEach(cleanup)

describe('PersonalWaypointCategoryVisibility', () => {
  it('shows a compact filter trigger and flat category rows with folder icons and numeric counts', async () => {
    const user = userEvent.setup()
    const onSetCategoryVisible = vi.fn()
    render(
      <PersonalWaypointCategoryVisibility
        categories={categories}
        hiddenCategories={['Study']}
        draftHiddenCategories={['Study']}
        pickerOpen
        onTogglePicker={() => undefined}
        onSetCategoryVisible={onSetCategoryVisible}
        onClear={() => undefined}
        onCancel={() => undefined}
        onDone={() => undefined}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Filter categories' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe('personal-waypoint-category-picker')
    expect(screen.getByRole('heading', { name: 'Selected (2/3)' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Selected' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'All categories' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Open / })).toBeNull()
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
    expect((screen.getByRole('checkbox', { name: 'Show Study markers' }) as HTMLInputElement).checked).toBe(false)
    expect(screen.getByText('Selected (2/3)').textContent).not.toContain('Changes pending')
    expect(screen.getByRole('searchbox', { name: 'Search categories' }).getAttribute('placeholder')).toBe('Search...')

    await user.click(screen.getByRole('checkbox', { name: 'Show Rest spot markers' }))
    expect(onSetCategoryVisible).toHaveBeenCalledWith('Rest spot', false)
  })

  it('filters category names and exposes Clear, Show all, Cancel, and Apply visibility actions', async () => {
    const user = userEvent.setup()
    const onClear = vi.fn()
    const onCancel = vi.fn()
    const onDone = vi.fn()
    const onSetCategoryVisible = vi.fn()
    render(
      <PersonalWaypointCategoryVisibility
        categories={categories}
        hiddenCategories={['Study']}
        draftHiddenCategories={['Study']}
        pickerOpen
        onTogglePicker={() => undefined}
        onSetCategoryVisible={onSetCategoryVisible}
        onClear={onClear}
        onCancel={onCancel}
        onDone={onDone}
      />,
    )

    await user.type(screen.getByRole('searchbox', { name: 'Search categories' }), 'study')
    expect(screen.getByRole('checkbox', { name: 'Show Study markers' })).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: 'Show Food & drink markers' })).toBeNull()

    await user.clear(screen.getByRole('searchbox', { name: 'Search categories' }))
    await user.click(screen.getByRole('button', { name: 'Show all' }))
    expect(onSetCategoryVisible).toHaveBeenCalledTimes(3)
    expect(onSetCategoryVisible).toHaveBeenCalledWith('Study', true)
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Apply (2)' }))
    expect(onClear).toHaveBeenCalledOnce()
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('keeps the filter panel hidden while the picker is closed', () => {
    render(
      <PersonalWaypointCategoryVisibility
        categories={categories}
        hiddenCategories={[]}
        draftHiddenCategories={[]}
        pickerOpen={false}
        onTogglePicker={() => undefined}
        onSetCategoryVisible={() => undefined}
        onClear={() => undefined}
        onCancel={() => undefined}
        onDone={() => undefined}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Filter categories' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Selected (3/3)' })).toBeNull()
  })
})
