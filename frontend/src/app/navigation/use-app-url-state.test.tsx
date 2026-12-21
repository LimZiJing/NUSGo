// @vitest-environment jsdom

import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppUrlStateSync, type UseAppUrlStateSyncOptions } from './use-app-url-state'

function baseOptions(overrides: Partial<UseAppUrlStateSyncOptions> = {}): UseAppUrlStateSyncOptions {
  return {
    view: 'stops',
    stopId: null,
    venueId: null,
    routeId: null,
    onPopState: vi.fn(),
    ...overrides,
  }
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
})

describe('useAppUrlStateSync', () => {
  it('does not write the URL until the first user action', () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    const replaceState = vi.spyOn(window.history, 'replaceState')
    const { rerender } = renderHook((options: UseAppUrlStateSyncOptions) => useAppUrlStateSync(options), {
      initialProps: baseOptions(),
    })

    rerender(baseOptions({ view: 'explore', routeId: 'A1' }))

    expect(window.location.search).toBe('')
    expect(pushState).not.toHaveBeenCalled()
    expect(replaceState).not.toHaveBeenCalled()
  })

  it('pushes user-initiated view and selection changes after a pointer or key action', () => {
    const { rerender } = renderHook((options: UseAppUrlStateSyncOptions) => useAppUrlStateSync(options), {
      initialProps: baseOptions(),
    })
    window.dispatchEvent(new Event('pointerdown'))

    rerender(baseOptions({ view: 'explore' }))
    expect(window.location.search).toBe('?view=explore')

    rerender(baseOptions({ view: 'explore', routeId: 'A1' }))
    expect(window.location.search).toBe('?view=explore&route=A1')

    rerender(baseOptions({ view: 'plan' }))
    expect(window.location.search).toBe('?view=plan')

    window.dispatchEvent(new Event('keydown'))
    rerender(baseOptions({ view: 'stops', stopId: 'STOP-A' }))
    expect(window.location.search).toBe('?view=stops&stop=STOP-A')
  })

  it('replaces the entry when a selection is cleared or the view is corrected', () => {
    const pushState = vi.spyOn(window.history, 'pushState')
    const replaceState = vi.spyOn(window.history, 'replaceState')
    const { rerender } = renderHook((options: UseAppUrlStateSyncOptions) => useAppUrlStateSync(options), {
      initialProps: baseOptions(),
    })
    window.dispatchEvent(new Event('pointerdown'))
    rerender(baseOptions({ view: 'stops', stopId: 'STOP-A' }))
    const pushesAfterSelect = pushState.mock.calls.length

    rerender(baseOptions({ view: 'stops' }))
    expect(window.location.search).toBe('?view=stops')
    expect(pushState.mock.calls.length).toBe(pushesAfterSelect)
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/?view=stops')

    window.history.replaceState(null, '', '/?view=explore&venue=BOGUS')
    rerender(baseOptions({ view: 'explore' }))
    expect(window.location.search).toBe('?view=explore')
    expect(pushState.mock.calls.length).toBe(pushesAfterSelect)
  })

  it('applies popstate queries through the callback without rewriting them', () => {
    const onPopState = vi.fn()
    const pushState = vi.spyOn(window.history, 'pushState')
    const replaceState = vi.spyOn(window.history, 'replaceState')
    renderHook(() => useAppUrlStateSync(baseOptions({ onPopState })))

    window.history.replaceState(null, '', '/?view=explore&venue=COM1-0210')
    window.dispatchEvent(new PopStateEvent('popstate'))

    expect(onPopState).toHaveBeenCalledWith({
      view: 'explore',
      stopId: null,
      venueId: 'COM1-0210',
      routeId: null,
    })
    expect(pushState).not.toHaveBeenCalled()
    expect(replaceState).toHaveBeenCalledTimes(1)
  })
})
