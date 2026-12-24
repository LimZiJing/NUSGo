// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackButton } from './back-button'

afterEach(cleanup)

describe('BackButton', () => {
  it('uses one neutral 36px icon control with an accessible name and title', () => {
    render(<BackButton label="Back to stops" title="Back" onClick={vi.fn()} />)

    const button = screen.getByRole('button', { name: 'Back to stops' })
    expect(button.className).toBe('button icon-button back-button')
    expect(button.getAttribute('data-variant')).toBe('quiet')
    expect(button.getAttribute('title')).toBe('Back')
    expect(button.textContent).toBe('')
    expect(button.querySelector('svg')).not.toBeNull()
  })

  it.each([
    ['Back to stops', 'Stops'],
    ['Back to bus routes', 'Bus routes'],
    ['Find venue', 'Find venue'],
  ])('shows where "%s" goes and keeps the full accessible name', (label, destination) => {
    render(<BackButton showDestination label={label} onClick={vi.fn()} />)

    const button = screen.getByRole('button', { name: label })
    expect(button.textContent).toBe(destination)
    expect(button.getAttribute('data-variant')).toBe('quiet')
    expect(button.querySelector('svg')).not.toBeNull()
  })
})
