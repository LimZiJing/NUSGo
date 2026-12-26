// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MainNavigation } from './main-navigation'

afterEach(cleanup)

describe('MainNavigation', () => {
  it('exposes exactly one current view for assistive technology', () => {
    const views = [
      { id: 'explore', label: 'Explore' },
      { id: 'stops', label: 'Stops' },
      { id: 'plan', label: 'Plan' },
    ] as const
    const view = render(<MainNavigation activeView="explore" onSelectView={vi.fn()} />)

    for (const activeView of views) {
      view.rerender(<MainNavigation activeView={activeView.id} onSelectView={vi.fn()} />)

      for (const navigationView of views) {
        const current = screen.getByRole('button', { name: navigationView.label })
        expect(current.getAttribute('aria-current')).toBe(
          navigationView.id === activeView.id ? 'page' : null,
        )
      }
    }
  })

  it('keeps each view label accessible and hides its decorative icon', () => {
    render(<MainNavigation activeView="stops" onSelectView={vi.fn()} />)

    for (const label of ['Explore', 'Stops', 'Plan']) {
      const button = screen.getByRole('button', { name: label })
      expect(button).toBeTruthy()
      expect(button.getAttribute('aria-label')).toBeNull()
    }
  })

  it('exposes the active view and lets the user select another view', async () => {
    const user = userEvent.setup()
    const onSelectView = vi.fn()
    render(<MainNavigation activeView="explore" onSelectView={onSelectView} />)

    const navigation = screen.getByRole('navigation', { name: 'Map navigation tabs' })
    const explore = screen.getByRole('button', { name: 'Explore' })
    const stops = screen.getByRole('button', { name: 'Stops' })

    expect(navigation).toBeTruthy()
    expect(navigation.hasAttribute('aria-hidden')).toBe(false)
    expect(navigation.hasAttribute('inert')).toBe(false)
    expect(explore.getAttribute('aria-current')).toBe('page')
    expect(explore.getAttribute('aria-controls')).toBe('explore-panel')
    expect(stops.getAttribute('aria-current')).toBeNull()
    await user.click(stops)

    expect(onSelectView).toHaveBeenCalledWith('stops')
    expect(stops).toBe(document.activeElement)
  })

  it('keeps view buttons keyboard focusable and activates them with Enter', async () => {
    const user = userEvent.setup()
    const onSelectView = vi.fn()
    render(<MainNavigation activeView="explore" onSelectView={onSelectView} />)

    const explore = screen.getByRole('button', { name: 'Explore' })
    const stops = screen.getByRole('button', { name: 'Stops' })
    await user.tab()
    expect(explore).toBe(document.activeElement)
    await user.tab()
    expect(stops).toBe(document.activeElement)
    await user.keyboard('{Enter}')

    expect(onSelectView).toHaveBeenCalledWith('stops')
  })

  it('removes the concealed tab bar from accessibility and focus', () => {
    render(<MainNavigation activeView="stops" onSelectView={vi.fn()} concealed />)

    const navigation = document.querySelector('.main-navigation')
    expect(navigation?.getAttribute('aria-hidden')).toBe('true')
    expect(navigation?.hasAttribute('inert')).toBe(true)
    expect(screen.queryByRole('navigation', { name: 'Map navigation tabs' })).toBeNull()
  })
})
