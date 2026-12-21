// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTransitIndex } from '../domain/transit'
import { createValidTransitNetwork } from '../domain/transit/test-fixtures'
import App from './app'
import { createInitialNavigationSessionState } from './navigation-session'

const appHarness = vi.hoisted(() => {
  const noop = () => undefined
  const locateUser = vi.fn()
  return {
    state: null as unknown,
    onMapCenterChange: null as ((center: readonly [number, number]) => void) | null,
    initialMapCenter: [103, 1] as readonly [number, number],
    session: {
      locateUser: vi.fn(),
      enableLocationTracking: vi.fn(),
    },
    commandLocateUser: locateUser,
    commands: new Proxy({ locateUser }, {
      get: (target, property) => target[property as keyof typeof target] ?? noop,
    }),
  }
})

vi.mock('./navigation-session-mount', () => ({
  createNavigationSessionMount: (
    _container: HTMLElement,
    dependencies: { onMapCenterChange?: (center: readonly [number, number]) => void },
  ) => {
    appHarness.onMapCenterChange = dependencies.onMapCenterChange ?? null
    dependencies.onMapCenterChange?.(appHarness.initialMapCenter)
    return {
      session: appHarness.session,
      dispose: () => undefined,
    }
  },
  createNavigationSessionCommandAdapter: () => () => appHarness.commands,
}))

vi.mock('./use-navigation-session', () => ({
  useNavigationSession: () => appHarness.state,
}))

vi.mock('../infrastructure/map/session', () => ({
  createMapSession: vi.fn(),
}))

beforeEach(() => {
  appHarness.state = createInitialNavigationSessionState()
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  appHarness.onMapCenterChange = null
  appHarness.initialMapCenter = [103, 1]
  localStorage.clear()
  appHarness.commandLocateUser.mockClear()
  appHarness.session.locateUser.mockClear()
  appHarness.session.enableLocationTracking.mockClear()
})

// Nearby cards expand within 250 m of the map centre, so tests that assert the
// closed-to-open transition start with the map away from the fixture stops.
const FAR_MAP_CENTRE: readonly [number, number] = [103.5, 1.5]
const STOP_A_MAP_CENTRE: readonly [number, number] = [103, 1]

function mockMobileViewport(): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

function mockDesktopViewport(): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

describe('mobile location control integration', () => {
  it('renders one mobile location action without a separate recenter action', () => {
    mockMobileViewport()

    render(<App />)

    expect(screen.getAllByRole('button', { name: 'Show my location' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Recenter map' })).toBeNull()
  })

  it('keeps the location control visible until the Plan sheet covers the map', async () => {
    const user = userEvent.setup()
    mockMobileViewport()

    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Plan' }))

    const sheet = document.querySelector('.plan-sheet')
    expect(sheet?.getAttribute('data-detent')).toBe('partial')
    expect(screen.getByRole('button', { name: 'Show my location' })).toBeTruthy()

    const handle = screen.getByRole('button', { name: 'Expand Plan trip panel' })
    await user.click(handle)
    expect(sheet?.getAttribute('data-detent')).toBe('full')
    expect(screen.queryByRole('button', { name: 'Show my location' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Reduce Plan trip panel' }))
    expect(sheet?.getAttribute('data-detent')).toBe('partial')
    expect(screen.getByRole('button', { name: 'Show my location' })).toBeTruthy()

    handle.focus()
    await user.keyboard('{ArrowDown}')
    expect(sheet?.getAttribute('data-detent')).toBe('collapsed')
    expect(screen.getByRole('button', { name: 'Show my location' })).toBeTruthy()

    const actions = document.querySelector('.map-control-actions')
    expect(actions?.querySelector('.map-control-action-slot')).toBeTruthy()
    expect(actions?.querySelector('.live-bus-toggle')).toBeTruthy()
    expect(actions?.querySelector('.more-entry-button')).toBeTruthy()
  })

  it('routes activation to the location command', async () => {
    const user = userEvent.setup()
    mockMobileViewport()

    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Show my location' }))

    expect(appHarness.commandLocateUser).toHaveBeenCalledOnce()
  })

  it('keeps the location action available while searching and after a fix arrives', async () => {
    mockMobileViewport()
    const user = userEvent.setup()
    const waitingState = {
      ...createInitialNavigationSessionState(),
      location: { status: 'requesting', latestFix: null },
    }
    appHarness.state = waitingState

    const { rerender } = render(<App />)

    const waitingButton = screen.getByRole('button', { name: 'Recenter map while finding your location' })
    expect(waitingButton.hasAttribute('disabled')).toBe(false)
    expect(waitingButton.getAttribute('aria-busy')).toBe('true')
    await user.click(waitingButton)
    expect(appHarness.commandLocateUser).toHaveBeenCalledOnce()

    appHarness.state = createInitialNavigationSessionState({
      status: 'tracking',
      latestFix: {
        longitude: 103,
        latitude: 1,
        accuracy: 10,
        timestamp: Date.now(),
      },
    })
    rerender(<App />)

    const readyButton = screen.getByRole('button', { name: 'Show my location' })
    expect(readyButton.hasAttribute('disabled')).toBe(false)
    expect(readyButton.getAttribute('aria-busy')).toBe('false')
  })

  it('uses the locate command for the automatic Nearby location request', async () => {
    mockMobileViewport()

    render(<App />)

    await vi.waitFor(() => expect(appHarness.session.locateUser).toHaveBeenCalledOnce())
    expect(appHarness.session.enableLocationTracking).not.toHaveBeenCalled()
  })

  it('opens Nearby timings after a successful automatic location fix without opening Favourites', async () => {
    const user = userEvent.setup()
    mockMobileViewport()
    appHarness.initialMapCenter = FAR_MAP_CENTRE
    localStorage.setItem('navus:favorite-stops:v1', JSON.stringify(['STOP-A']))
    const initialState = {
      ...createInitialNavigationSessionState(),
      transitIndex: createTransitIndex(createValidTransitNetwork()),
    }
    appHarness.state = initialState

    const { rerender } = render(<App />)

    await vi.waitFor(() => expect(appHarness.session.locateUser).toHaveBeenCalledOnce())
    expect(screen.getByRole('button', { name: 'Expand Stop A, bus stop arrival times' })).toBeTruthy()

    appHarness.state = {
      ...initialState,
      location: {
        status: 'tracking',
        latestFix: {
          longitude: 103,
          latitude: 1,
          accuracy: 10,
          timestamp: Date.now(),
        },
      },
    }
    rerender(<App />)
    await act(async () => {
      appHarness.onMapCenterChange?.(STOP_A_MAP_CENTRE)
    })

    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Collapse Stop A, bus stop arrival times' })).toBeTruthy())
    await user.click(screen.getByRole('button', { name: 'Favourites' }))

    expect(screen.getByRole('button', { name: 'Expand Stop A, bus stop arrival times' })).toBeTruthy()
  })

  it('opens stops that become Nearby after the location-driven recenter completes', async () => {
    mockMobileViewport()
    const network = createValidTransitNetwork()
    network.stops[1] = { ...network.stops[1], latitude: 1, longitude: 103.02 }
    const initialState = {
      ...createInitialNavigationSessionState(),
      transitIndex: createTransitIndex(network),
    }
    appHarness.state = initialState

    const { rerender } = render(<App />)

    await vi.waitFor(() => expect(appHarness.session.locateUser).toHaveBeenCalledOnce())

    appHarness.state = {
      ...initialState,
      location: {
        status: 'tracking',
        latestFix: {
          longitude: 103.02,
          latitude: 1,
          accuracy: 10,
          timestamp: Date.now(),
        },
      },
    }
    rerender(<App />)
    await act(async () => {
      appHarness.onMapCenterChange?.([103.02, 1])
    })

    await vi.waitFor(() => expect(
      screen.getByRole('button', { name: 'Collapse Stop B, bus stop arrival times' }),
    ).toBeTruthy())
  })

  it('opens Nearby timings when the location button succeeds with an active fix', async () => {
    const user = userEvent.setup()
    mockMobileViewport()
    appHarness.initialMapCenter = FAR_MAP_CENTRE
    appHarness.state = {
      ...createInitialNavigationSessionState({
        status: 'tracking',
        latestFix: {
          longitude: 103,
          latitude: 1,
          accuracy: 10,
          timestamp: Date.now(),
        },
      }),
      transitIndex: createTransitIndex(createValidTransitNetwork()),
    }

    render(<App />)

    expect(screen.getByRole('button', { name: 'Expand Stop A, bus stop arrival times' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Show my location' }))
    await act(async () => {
      appHarness.onMapCenterChange?.(STOP_A_MAP_CENTRE)
    })

    expect(screen.getByRole('button', { name: 'Collapse Stop A, bus stop arrival times' })).toBeTruthy()
    expect(appHarness.commandLocateUser).toHaveBeenCalledOnce()
  })

  it('keeps Favourites timings expanded when the location button moves the map', async () => {
    const user = userEvent.setup()
    mockMobileViewport()
    localStorage.setItem('navus:favorite-stops:v1', JSON.stringify(['STOP-A']))
    appHarness.state = {
      ...createInitialNavigationSessionState({
        status: 'tracking',
        latestFix: {
          longitude: 103,
          latitude: 1,
          accuracy: 10,
          timestamp: Date.now(),
        },
      }),
      transitIndex: createTransitIndex(createValidTransitNetwork()),
    }

    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Favourites' }))
    await user.click(screen.getByRole('button', { name: 'Expand Stop A, bus stop arrival times' }))
    expect(screen.getByRole('button', { name: 'Collapse Stop A, bus stop arrival times' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Show my location' }))

    expect(screen.getByRole('button', { name: 'Collapse Stop A, bus stop arrival times' })).toBeTruthy()
  })

  it('keeps Nearby timings closed when the automatic location request fails', async () => {
    mockMobileViewport()
    appHarness.initialMapCenter = FAR_MAP_CENTRE
    const initialState = {
      ...createInitialNavigationSessionState(),
      transitIndex: createTransitIndex(createValidTransitNetwork()),
    }
    appHarness.state = initialState

    const { rerender } = render(<App />)

    await vi.waitFor(() => expect(appHarness.session.locateUser).toHaveBeenCalledOnce())
    expect(screen.getByRole('button', { name: 'Expand Stop A, bus stop arrival times' })).toBeTruthy()

    appHarness.state = {
      ...initialState,
      location: { status: 'denied', latestFix: null },
    }
    rerender(<App />)

    expect(screen.getByRole('button', { name: 'Expand Stop A, bus stop arrival times' })).toBeTruthy()
  })

  it('groups desktop map controls into one layout stack in visual order', () => {
    mockDesktopViewport()

    render(<App />)

    const stack = document.querySelector('.map-control-stack')
    const actions = stack?.querySelector('.map-control-actions')
    expect(actions?.querySelector('.live-bus-toggle')).toBeTruthy()
    expect(actions?.querySelector('.map-control-action-slot .location-control')).toBeTruthy()
    expect(actions?.querySelector('.more-entry-button')).toBeTruthy()
    expect(Array.from(actions?.querySelectorAll('button') ?? []).map((button) => button.getAttribute('aria-label')))
      .toEqual(['Live buses', 'Show my location', 'More'])
    expect(stack?.querySelector('.map-legend')).toBeTruthy()
  })
})
