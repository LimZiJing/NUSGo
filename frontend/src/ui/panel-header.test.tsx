// @vitest-environment jsdom

import { createRef } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PanelHeader } from './panel-header'

afterEach(cleanup)

describe('PanelHeader', () => {
  it('places back before the title and the action after it in reading order', async () => {
    const onBack = vi.fn()
    render(
      <PanelHeader
        title="University Hall"
        backLabel="Back to stops"
        onBack={onBack}
        action={<button type="button">Add</button>}
      />,
    )

    const back = screen.getByRole('button', { name: 'Back to stops' })
    const heading = screen.getByRole('heading', { level: 2, name: 'University Hall' })
    const action = screen.getByRole('button', { name: 'Add' })
    expect(back.compareDocumentPosition(heading)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(heading.compareDocumentPosition(action)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    await userEvent.setup().click(back)
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('makes the title focusable only when the page moves focus to it', () => {
    const headingRef = createRef<HTMLHeadingElement>()
    const { rerender } = render(<PanelHeader title="COM1" headingLevel={3} headingRef={headingRef} headingLabel="COM1, building" />)

    const heading = screen.getByRole('heading', { level: 3, name: 'COM1, building' })
    expect(headingRef.current).toBe(heading)
    expect(heading.getAttribute('tabindex')).toBe('-1')

    rerender(<PanelHeader title="COM1" />)
    expect(screen.getByRole('heading', { level: 2 }).hasAttribute('tabindex')).toBe(false)
  })

  it('leaves out empty rows and shows no back control without a handler', () => {
    const { container, rerender } = render(<PanelHeader title="COM1" subtitle="" backLabel="Find venue" meta={null} />)

    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('.panel-header-subtitle')).toBeNull()
    expect(container.querySelector('.panel-header-meta')).toBeNull()

    rerender(<PanelHeader title="COM1" subtitle="13 Computing Drive" meta={<span>Floor 2</span>} />)
    expect(container.querySelector('.panel-header-subtitle')?.textContent).toBe('13 Computing Drive')
    expect(container.querySelector('.panel-header-meta')?.textContent).toBe('Floor 2')
  })
})
