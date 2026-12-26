// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VenueMap } from '@nusgo/shared/venue/types'
import { createTransitIndex } from '../../../domain/transit'
import { createValidTransitNetwork } from '../../../domain/transit/test-fixtures'
import { EMPTY_BUILDING_INDEX } from '../../../domain/venue/building-index'
import { linkVenuesToBuildings } from '../../../domain/venue/building-links'
import type { ExploreSearchKind } from '../../../domain/venue/explore-search'
import { VenueSearch } from './venue-search'

afterEach(cleanup)

const venues: VenueMap = {
  'STOP-LAB': { kind: 'room', roomName: 'Stop A' },
  'yih-central-square': {
    kind: 'food', name: 'YIH (Central Square)', foodType: 'canteen', location: { x: 103.77477, y: 1.2985 },
  },
  'starbucks-cde': {
    kind: 'food', name: 'Starbucks (CDE)', foodType: 'drinks & snacks', location: { x: 103.77, y: 1.29 },
  },
  'wild-skew': {
    kind: 'food', name: 'Wild Skew', foodType: 'restaurant', location: { x: 103.77, y: 1.29 },
  },
}
const transitIndex = createTransitIndex(createValidTransitNetwork())

function renderSearch(query: string) {
  const onSelect = vi.fn()
  const onStopSelect = vi.fn()
  render(
    <VenueSearch
      venues={venues}
      buildings={EMPTY_BUILDING_INDEX}
      buildingLinks={linkVenuesToBuildings(venues, EMPTY_BUILDING_INDEX)}
      transitIndex={transitIndex}
      kind={null}
      query={query}
      minimized={false}
      inputRef={createRef<HTMLInputElement>()}
      onQueryChange={vi.fn()}
      onKindChange={vi.fn()}
      onSelect={onSelect as never}
      onBuildingSelect={vi.fn()}
      onStopSelect={onStopSelect as never}
    />,
  )
  return { onSelect, onStopSelect }
}

function SearchHarness({ initialKind = null }: { readonly initialKind?: ExploreSearchKind | null } = {}) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<ExploreSearchKind | null>(initialKind)
  return (
    <VenueSearch
      venues={venues}
      buildings={EMPTY_BUILDING_INDEX}
      buildingLinks={linkVenuesToBuildings(venues, EMPTY_BUILDING_INDEX)}
      transitIndex={transitIndex}
      kind={kind}
      query={query}
      minimized={false}
      inputRef={createRef<HTMLInputElement>()}
      onQueryChange={setQuery}
      onKindChange={setKind}
      onSelect={vi.fn() as never}
      onBuildingSelect={vi.fn()}
      onStopSelect={vi.fn() as never}
    />
  )
}

describe('VenueSearch', () => {
  it('renders a stop with the bus icon, accessible label and focus id', () => {
    renderSearch('stop a')
    const stopButton = screen.getByRole('button', { name: 'Stop A, bus stop, code STOP-A' })
    expect(stopButton.dataset.focusId).toBe('stop-result-STOP-A')
    expect(stopButton.querySelector('.location-identity-icon--stop')).not.toBeNull()
    expect(stopButton.textContent).toContain('A, STOP-A')
  })

  it('keeps a same-named Room as its own result', () => {
    const { onSelect, onStopSelect } = renderSearch('stop a')
    const roomButton = screen.getByRole('button', { name: 'STOP-LAB, room, Stop A' })
    expect(roomButton.dataset.focusId).toBe('venue-result-STOP-LAB')
    expect(roomButton.querySelector('.location-identity-icon--venue')).not.toBeNull()
    fireEvent.click(roomButton)
    expect(onSelect).toHaveBeenCalledOnce()
    expect((onSelect.mock.calls[0]?.[0] as { code: string }).code).toBe('STOP-LAB')
    expect(onStopSelect).not.toHaveBeenCalled()
  })

  it.each([
    ['yih', 'YIH (Central Square), Canteen', 'lucide-cooking-pot'],
    ['starbucks', 'Starbucks (CDE), Drinks & snacks', 'lucide-coffee'],
    ['wild skew', 'Wild Skew, Restaurant', 'lucide-utensils'],
  ])('searches Food by name and type: %s', (query, accessibleName, iconClass) => {
    renderSearch(query)
    const food = screen.getByRole('button', { name: accessibleName })
    expect(food.dataset.focusId).toContain('venue-result-')
    expect(food.querySelector('.location-identity-icon--food')).not.toBeNull()
    expect(food.querySelector(`.${iconClass}`)).not.toBeNull()
  })

  it('does not show a FoodType filter', () => {
    renderSearch('')
    expect(screen.queryByLabelText('Place category')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByText('Search for a venue or bus stop')).toBeTruthy()
  })

  it('shows four venue-kind shortcuts with icons below the search field', () => {
    renderSearch('')
    const group = screen.getByRole('group', { name: 'Browse by kind' })
    const shortcuts = within(group).getAllByRole('button')
    expect(shortcuts.map((button) => button.textContent)).toEqual(['Rooms', 'Food', 'Buildings', 'Bus stops'])
    expect(shortcuts.every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true)
    expect(group.querySelector('.location-identity-icon--venue')).not.toBeNull()
    expect(group.querySelector('.location-identity-icon--food')).not.toBeNull()
    expect(group.querySelector('.lucide-utensils')).not.toBeNull()
    expect(group.querySelector('.lucide-cooking-pot')).toBeNull()
    expect(group.querySelector('.location-identity-icon--building')).not.toBeNull()
    expect(group.querySelector('.location-identity-icon--stop')).not.toBeNull()
  })

  it('opens a kind-filtered list from a shortcut and toggles it closed', () => {
    render(<SearchHarness />)
    const food = screen.getByRole('button', { name: 'Food' })
    fireEvent.click(food)
    expect(food.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('group', { name: 'Food results' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'YIH (Central Square), Canteen' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'STOP-LAB, room, Stop A' })).toBeNull()
    fireEvent.click(food)
    expect(food.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('Search for a venue or bus stop')).toBeTruthy()
  })

  it('hides the shortcuts and clears the kind filter when typing', () => {
    render(<SearchHarness />)
    fireEvent.click(screen.getByRole('button', { name: 'Rooms' }))
    expect(screen.getByRole('group', { name: 'Rooms results' })).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'stop a' } })
    expect(screen.queryByRole('group', { name: 'Browse by kind' })).toBeNull()
    expect(screen.getByRole('button', { name: 'STOP-LAB, room, Stop A' })).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    expect(screen.getByRole('group', { name: 'Browse by kind' })).toBeTruthy()
    expect(screen.getByText('Search for a venue or bus stop')).toBeTruthy()
  })

  it('hides the shortcuts when the sheet is minimized', () => {
    render(
      <VenueSearch
        venues={venues}
        buildings={EMPTY_BUILDING_INDEX}
        buildingLinks={linkVenuesToBuildings(venues, EMPTY_BUILDING_INDEX)}
        transitIndex={transitIndex}
        kind={null}
        query=""
        minimized
        inputRef={createRef<HTMLInputElement>()}
        onQueryChange={vi.fn()}
        onKindChange={vi.fn()}
        onSelect={vi.fn() as never}
        onBuildingSelect={vi.fn()}
        onStopSelect={vi.fn() as never}
      />,
    )
    expect(screen.queryByRole('group', { name: 'Browse by kind' })).toBeNull()
  })

  it('shows skeleton result rows while venue data is loading and unavailable after loading ends without data', () => {
    const baseProps = {
      buildings: EMPTY_BUILDING_INDEX,
      buildingLinks: linkVenuesToBuildings({}, EMPTY_BUILDING_INDEX),
      transitIndex,
      kind: null,
      query: '',
      minimized: false,
      inputRef: createRef<HTMLInputElement>(),
      onQueryChange: vi.fn(),
      onKindChange: vi.fn(),
      onSelect: vi.fn() as never,
      onBuildingSelect: vi.fn(),
      onStopSelect: vi.fn() as never,
    }
    const { container, rerender } = render(<VenueSearch {...baseProps} venues={null} loading />)

    const busyResults = container.querySelector('.explore-content-results--loading')
    expect(busyResults?.getAttribute('aria-busy')).toBe('true')
    expect(container.querySelector('.ui-skeleton-list--result')?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelectorAll('.ui-skeleton-row--result')).toHaveLength(5)
    expect(screen.queryByText(/Find venue is unavailable/)).toBeNull()
    expect(screen.queryByRole('group', { name: 'Browse by kind' })).toBeNull()

    rerender(<VenueSearch {...baseProps} venues={null} loading={false} />)
    expect(screen.getByText('Find venue is unavailable right now. Bus route browsing is still available.')).toBeTruthy()
    expect(container.querySelector('.ui-skeleton-list--result')).toBeNull()
  })
})
