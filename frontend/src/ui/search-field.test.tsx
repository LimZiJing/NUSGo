// @vitest-environment jsdom

import { createRef } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SearchField } from './search-field'

afterEach(cleanup)

describe('SearchField', () => {
  it('shows the shared clear control only with a value and restores input focus', async () => {
    const user = userEvent.setup()
    const onClear = vi.fn()
    const inputRef = createRef<HTMLInputElement>()
    const { rerender } = render(
      <SearchField aria-label="Search saved places" value="" inputRef={inputRef} onClear={onClear} />,
    )

    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
    rerender(
      <SearchField aria-label="Search saved places" value="bench" inputRef={inputRef} onClear={onClear} />,
    )
    const clear = screen.getByRole('button', { name: 'Clear search' })
    expect(clear.className).toContain('icon-button')
    await user.click(clear)
    expect(onClear).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(inputRef.current)

    rerender(
      <SearchField
        aria-label="Search saved places"
        value="bench"
        inputRef={inputRef}
        onClear={onClear}
        clearLabel="Clear saved places search"
      />,
    )
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clear saved places search' }))
  })
})
