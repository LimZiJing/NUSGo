// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BackButton } from './back-button'

afterEach(cleanup)

describe('BackButton', () => {
  it('uses one neutral 44px round control with an accessible name and title', () => {
    render(<BackButton label="Back to stops" title="Back" onClick={vi.fn()} />)

    const button = screen.getByRole('button', { name: 'Back to stops' })
    expect(button.className).toBe('button icon-button back-button panel-header-button')
    expect(button.getAttribute('data-variant')).toBe('quiet')
    expect(button.getAttribute('data-size')).toBe('lg')
    expect(button.getAttribute('title')).toBe('Back')
    expect(button.textContent).toBe('')
    expect(button.querySelector('svg')).not.toBeNull()
  })
})
