// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StatusIcon } from './status-icon'

afterEach(cleanup)

describe('StatusIcon', () => {
  it('keeps a text status replaceable by an accessible glyph', () => {
    render(<StatusIcon icon={<span data-testid="glyph" />} label="No live timing" tone="warning" />)

    const status = screen.getByRole('img', { name: 'No live timing' })
    expect(status.getAttribute('title')).toBe('No live timing')
    expect(status.classList.contains('status-icon--warning')).toBe(true)
    expect(status.querySelector('[data-testid="glyph"]')).not.toBeNull()
  })
})
