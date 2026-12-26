// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './error-boundary'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function ThrowingChild(): never {
  throw new Error('private render failure detail')
}

describe('ErrorBoundary', () => {
  it('renders its children when nothing throws', () => {
    render(<ErrorBoundary><p>Healthy panel</p></ErrorBoundary>)

    expect(screen.getByText('Healthy panel')).toBeTruthy()
  })

  it('shows a user-safe root fallback with a working Reload action and logs the error', async () => {
    const user = userEvent.setup()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const onReload = vi.fn()
    render(
      <ErrorBoundary variant="root" onReload={onReload}>
        <ThrowingChild />
      </ErrorBoundary>,
    )

    const fallback = screen.getByRole('alert')
    expect(fallback.textContent).toContain('Something went wrong')
    expect(fallback.textContent).toContain('Reload NUSGo to try again.')
    expect(fallback.textContent).not.toContain('private render failure detail')

    await user.click(screen.getByRole('button', { name: 'Reload' }))
    expect(onReload).toHaveBeenCalledOnce()
    expect(consoleError).toHaveBeenCalled()
  })

  it('keeps sibling content usable when a feature panel throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <div>
        <ErrorBoundary>
          <ThrowingChild />
        </ErrorBoundary>
        <button type="button">Map control</button>
      </div>,
    )

    const fallback = screen.getByRole('alert')
    expect(fallback.textContent).toContain('This panel could not be displayed')
    expect(fallback.textContent).toContain('Reload to try again.')
    expect(screen.getByRole('button', { name: 'Map control' })).toBeTruthy()
  })
})
