// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FavouritesSection } from './favourites-section'

function StatefulFavouritesSection() {
  const [stops, setStops] = useState([
    { id: 'COM3', name: 'COM3 (Opp COM2)' },
    { id: 'COM2', name: 'COM2 (Opp COM3)' },
  ])

  return (
    <FavouritesSection
      stops={stops}
      onReorderFavorite={(stopId, targetIndex) => {
        setStops((currentStops) => {
          const from = currentStops.findIndex((stop) => stop.id === stopId)
          if (from < 0 || targetIndex < 0 || targetIndex >= currentStops.length) return currentStops
          const nextStops = [...currentStops]
          const [movedStop] = nextStops.splice(from, 1)
          if (!movedStop) return currentStops
          nextStops.splice(targetIndex, 0, movedStop)
          return nextStops
        })
        return true
      }}
      onRemoveFavorite={(stopId) => setStops((currentStops) => (
        currentStops.filter((stop) => stop.id !== stopId)
      ))}
      onClearFavorites={() => setStops([])}
    />
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Favourites settings', () => {
  it('shows grip and remove controls in edit mode and confirms clearing all', async () => {
    const user = userEvent.setup()
    const onReorderFavorite = vi.fn(() => true)
    const onRemoveFavorite = vi.fn()
    const onClearFavorites = vi.fn()
    const confirm = vi.fn().mockReturnValue(false)
    vi.stubGlobal('confirm', confirm)
    const { container } = render(
      <FavouritesSection
        stops={[
          { id: 'COM3', name: 'COM3 (Opp COM2)' },
          { id: 'COM2', name: 'COM2 (Opp COM3)' },
        ]}
        onReorderFavorite={onReorderFavorite}
        onRemoveFavorite={onRemoveFavorite}
        onClearFavorites={onClearFavorites}
      />,
    )

    expect(screen.getByRole('list', { name: 'Favourite bus stops' }).className).toContain('settings-favourite-list')
    expect(screen.getByText('COM3 (Opp COM2)')).toBeTruthy()
    expect(screen.getByText('COM2 (Opp COM3)')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Favourite stops 2' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Manage in Stops' })).toBeNull()
    expect(screen.queryByRole('button', { name: /More actions for/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull()
    expect(container.querySelector('.saved-list-row')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Edit list' }))
    expect(screen.getByRole('button', { name: 'Done' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('button', { name: /Move .* (up|down)/ })).toBeNull()
    expect(screen.queryByText(/Edit list mode/)).toBeNull()

    const reorder = screen.getByRole('button', { name: 'Reorder COM2 (Opp COM3)' })
    reorder.focus()
    await user.keyboard('{Space}{ArrowUp}{Enter}')
    expect(onReorderFavorite).toHaveBeenCalledWith('COM2', 0)
    expect(screen.getByText('COM2 (Opp COM3) moved to position 1 of 2.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Remove COM3 (Opp COM2) from favourites' }))
    expect(onRemoveFavorite).toHaveBeenCalledWith('COM3')
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Favourite stops 2' }))

    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(confirm).toHaveBeenCalledWith('Clear all favourite bus stops?')
    expect(onClearFavorites).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(onClearFavorites).toHaveBeenCalledOnce()
  })

  it('shows a compact empty state when the list is empty', () => {
    render(
      <FavouritesSection
        stops={[]}
        onReorderFavorite={vi.fn(() => true)}
        onRemoveFavorite={vi.fn()}
        onClearFavorites={vi.fn()}
      />,
    )

    expect(screen.getByText('No favourites yet.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit list' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Manage in Stops' })).toBeNull()
  })

  it('keeps focus on the moved row and restores it after removing rows', async () => {
    const user = userEvent.setup()
    render(<StatefulFavouritesSection />)

    await user.click(screen.getByRole('button', { name: 'Edit list' }))
    const reorder = screen.getByRole('button', { name: 'Reorder COM2 (Opp COM3)' })
    reorder.focus()
    await user.keyboard('{Space}{ArrowUp}{Enter}')

    expect(screen.getByRole('list', { name: 'Favourite bus stops' }).textContent)
      .toContain('COM2 (Opp COM3)COM3 (Opp COM2)')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reorder COM2 (Opp COM3)' }))

    await user.click(screen.getByRole('button', { name: 'Remove COM2 (Opp COM3) from favourites' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Favourite stops 1' }))

    await user.click(screen.getByRole('button', { name: 'Remove COM3 (Opp COM2) from favourites' }))
    expect(document.activeElement).toBe(screen.getByText('No favourites yet.'))
  })
})
