// @vitest-environment jsdom

import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getShuttleArrivalPollSchedule,
  type ShuttleArrivalSnapshot,
} from '../../../domain/transit/arrivals'
import {
  getPublicBusArrivalPollSchedule,
  isOlderPublicBusArrivalSnapshot,
  type PublicBusArrivalSnapshot,
} from '../../../domain/transit/public-bus-arrivals'
import {
  type StopsArrivalLoader,
  type StopsArrivalSchedule,
  type StopsArrivalStopRequest,
  useStopsArrivals,
} from './use-stops-arrivals'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const stops: readonly StopsArrivalStopRequest[] = [
  { stopId: 'STOP-A', stopName: 'Stop A' },
]

const snapshot: ShuttleArrivalSnapshot = {
  observedAt: '2026-09-30T00:00:00.000Z',
  expiresAt: '2026-09-30T00:01:00.000Z',
  stops: { 'STOP-A': {} },
}

const refreshedSnapshot: ShuttleArrivalSnapshot = {
  observedAt: '2026-09-30T00:00:30.000Z',
  expiresAt: '2026-09-30T00:01:30.000Z',
  stops: { 'STOP-A': {} },
}

function Probe({
  client,
  active,
  stops: requestedStops = stops,
  schedule,
}: {
  readonly client: StopsArrivalLoader
  readonly active: boolean
  readonly stops?: readonly StopsArrivalStopRequest[]
  readonly schedule?: StopsArrivalSchedule<ShuttleArrivalSnapshot>
}) {
  const state = useStopsArrivals(client, active, requestedStops, undefined, schedule)
  return (
    <>
      <output data-testid="status">{state.status}</output>
      <output data-testid="failed-polls">{state.failedPolls}</output>
      <output data-testid="snapshot">{state.snapshot?.observedAt ?? 'none'}</output>
      <output data-testid="received-at">{state.snapshotReceivedAtMs ?? 'none'}</output>
      <output data-testid="now">{state.nowMs}</output>
    </>
  )
}

function PublicBusProbe({
  client,
}: {
  readonly client: StopsArrivalLoader<PublicBusArrivalSnapshot>
}) {
  const state = useStopsArrivals(
    client,
    true,
    stops,
    isOlderPublicBusArrivalSnapshot,
    getPublicBusArrivalPollSchedule,
  )
  return <output data-testid="public-snapshot">{state.snapshot?.observedAt ?? 'none'}</output>
}

describe('useStopsArrivals', () => {
  it('loads immediately and refreshes active Stops at the 30-second interval', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)

    render(<Probe client={client} active />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()
    expect(screen.getByTestId('status').textContent).toBe('ready')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })

    expect(client).toHaveBeenCalledTimes(2)
  })

  it('does not tick between polls and re-stamps the snapshot when a poll lands', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-30T00:00:00.000Z'))
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)

    render(<Probe client={client} active />)
    await act(async () => undefined)
    const startMs = Date.parse('2026-09-30T00:00:00.000Z')
    expect(screen.getByTestId('received-at').textContent).toBe(String(startMs))
    expect(screen.getByTestId('now').textContent).toBe(String(startMs))

    await act(async () => {
      await vi.advanceTimersByTimeAsync(29_000)
    })
    expect(screen.getByTestId('received-at').textContent).toBe(String(startMs))
    expect(screen.getByTestId('now').textContent).toBe(String(startMs))

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    expect(screen.getByTestId('received-at').textContent).toBe(String(startMs + 30_000))
    expect(screen.getByTestId('now').textContent).toBe(String(startMs + 30_000))
  })

  it('refreshes immediately when the page returns to the foreground', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })

    try {
      render(<Probe client={client} active />)
      await act(async () => undefined)
      expect(client).toHaveBeenCalledOnce()

      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(client).toHaveBeenCalledOnce()

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      expect(client).toHaveBeenCalledTimes(2)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000)
      })
      expect(client).toHaveBeenCalledTimes(3)
    } finally {
      if (visibilityDescriptor) {
        Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
      } else {
        Reflect.deleteProperty(document, 'visibilityState')
      }
    }
  })

  it('refreshes when a frozen page is restored without a visibility change event', async () => {
    const client: StopsArrivalLoader = vi.fn()
      .mockResolvedValueOnce(snapshot)
      .mockResolvedValueOnce(refreshedSnapshot)

    render(<Probe client={client} active />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      window.dispatchEvent(new Event('pageshow'))
    })

    expect(client).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('snapshot').textContent).toBe(refreshedSnapshot.observedAt)
  })

  it('keeps an in-flight request alive when multiple foreground events arrive', async () => {
    const requestSignals: AbortSignal[] = []
    const client: StopsArrivalLoader = vi.fn((_requestedStops, signal) => {
      requestSignals.push(signal)
      return new Promise<ShuttleArrivalSnapshot>(() => undefined)
    })
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    const removeWindowListener = vi.spyOn(window, 'removeEventListener')
    const { unmount } = render(<Probe client={client} active />)
    await act(async () => undefined)

    try {
      expect(client).toHaveBeenCalledOnce()

      await act(async () => {
        window.dispatchEvent(new Event('pageshow'))
        document.dispatchEvent(new Event('visibilitychange'))
        window.dispatchEvent(new Event('focus'))
      })

      expect(client).toHaveBeenCalledOnce()
      expect(requestSignals[0]?.aborted).toBe(false)
    } finally {
      unmount()
      if (visibilityDescriptor) {
        Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
      } else {
        Reflect.deleteProperty(document, 'visibilityState')
      }
      removeWindowListener.mockRestore()
    }
  })

  it('does not reload when the same stop request is recreated', async () => {
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)
    const { rerender } = render(<Probe client={client} active stops={[...stops]} />)
    await act(async () => undefined)

    rerender(<Probe client={client} active stops={[...stops]} />)
    await act(async () => undefined)

    expect(client).toHaveBeenCalledOnce()
  })

  it('does not reload when the same stop requests are reordered', async () => {
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)
    const firstOrder = [
      { stopId: 'STOP-A', stopName: 'Stop A' },
      { stopId: 'STOP-B', stopName: 'Stop B' },
    ]
    const secondOrder = [...firstOrder].reverse()
    const { rerender } = render(<Probe client={client} active stops={firstOrder} />)
    await act(async () => undefined)

    rerender(<Probe client={client} active stops={secondOrder} />)
    await act(async () => undefined)

    expect(client).toHaveBeenCalledOnce()
  })

  it('keeps the previous snapshot visible while a refresh is in flight', async () => {
    vi.useFakeTimers()
    let resolveRefresh: (value: ShuttleArrivalSnapshot) => void = () => undefined
    const client: StopsArrivalLoader = vi.fn()
      .mockResolvedValueOnce(snapshot)
      .mockImplementationOnce(() => new Promise((resolve) => {
        resolveRefresh = resolve
      }))

    render(<Probe client={client} active />)
    await act(async () => undefined)
    expect(screen.getByTestId('snapshot').textContent).toBe(snapshot.observedAt)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })

    expect(screen.getByTestId('status').textContent).toBe('refreshing')
    expect(screen.getByTestId('snapshot').textContent).toBe(snapshot.observedAt)

    resolveRefresh(refreshedSnapshot)
    await act(async () => undefined)
    expect(screen.getByTestId('status').textContent).toBe('ready')
    expect(screen.getByTestId('snapshot').textContent).toBe(refreshedSnapshot.observedAt)
  })

  it('keeps the previous snapshot visible when a refresh fails', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn()
      .mockResolvedValueOnce(snapshot)
      .mockRejectedValueOnce(new Error('provider unavailable'))

    render(<Probe client={client} active />)
    await act(async () => undefined)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })

    expect(screen.getByTestId('status').textContent).toBe('error')
    expect(screen.getByTestId('snapshot').textContent).toBe(snapshot.observedAt)
  })

  it('counts failed polls in a row through refreshes and resets on success', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn()
      .mockResolvedValueOnce(snapshot)
      .mockRejectedValueOnce(new Error('provider unavailable'))
      .mockRejectedValueOnce(new Error('provider unavailable'))
      .mockResolvedValueOnce(refreshedSnapshot)

    render(<Probe client={client} active />)
    await act(async () => undefined)
    expect(screen.getByTestId('failed-polls').textContent).toBe('0')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(screen.getByTestId('failed-polls').textContent).toBe('1')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(screen.getByTestId('failed-polls').textContent).toBe('2')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(screen.getByTestId('failed-polls').textContent).toBe('0')
  })

  it('debounces rapid stop-set changes and loads the latest set', async () => {
    vi.useFakeTimers()
    const nextStops = [{ stopId: 'STOP-B', stopName: 'Stop B' }]
    const latestStops = [{ stopId: 'STOP-C', stopName: 'Stop C' }]
    const client = vi.fn<StopsArrivalLoader>(async () => snapshot)
    const { rerender } = render(<Probe client={client} active />)
    await act(async () => undefined)

    rerender(<Probe client={client} active stops={nextStops} />)
    rerender(<Probe client={client} active stops={latestStops} />)
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(149)
    })
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(client).toHaveBeenCalledTimes(2)
    expect(client.mock.calls[1]?.[0]).toEqual(latestStops)
  })

  it('does not expose the previous snapshot while the requested stop set changes', async () => {
    vi.useFakeTimers()
    const nextStops = [{ stopId: 'STOP-B', stopName: 'Stop B' }]
    const client = vi.fn<StopsArrivalLoader>()
      .mockResolvedValueOnce(snapshot)
      .mockImplementationOnce(() => new Promise(() => undefined))
    const { rerender } = render(<Probe client={client} active />)
    await act(async () => undefined)

    rerender(<Probe client={client} active stops={nextStops} />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150)
    })

    expect(screen.getByTestId('snapshot').textContent).toBe('none')
  })

  it('does not replace a current snapshot with an older generation', async () => {
    vi.useFakeTimers()
    const currentSnapshot = {
      ...snapshot,
      observedAt: '2026-09-30T00:00:10.000Z',
      snapshotVersion: '2026-09-30T00:00:10.000Z-2',
    }
    const olderSnapshot = {
      ...snapshot,
      observedAt: '2026-09-30T00:00:09.000Z',
      snapshotVersion: '2026-09-30T00:00:09.000Z-1',
    }
    const client: StopsArrivalLoader = vi.fn()
      .mockResolvedValueOnce(currentSnapshot)
      .mockResolvedValueOnce(olderSnapshot)

    render(<Probe client={client} active />)
    await act(async () => undefined)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })

    expect(screen.getByTestId('snapshot').textContent).toBe(currentSnapshot.observedAt)
  })

  it('does not request before it has been active', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)

    const { rerender } = render(<Probe client={client} active={false} />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000)
    })
    expect(client).not.toHaveBeenCalled()

    rerender(<Probe client={client} active />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()
  })

  it('keeps refreshing the last stop set in the background after becoming inactive', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)
    const otherStops = [{ stopId: 'STOP-B', stopName: 'Stop B' }]

    const { rerender } = render(<Probe client={client} active />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()

    rerender(<Probe client={client} active={false} stops={otherStops} />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })

    expect(client).toHaveBeenCalledTimes(2)
    expect(vi.mocked(client).mock.calls[1]?.[0]).toEqual(stops)
    expect(screen.getByTestId('snapshot').textContent).toBe(snapshot.observedAt)

    rerender(<Probe client={client} active />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('status').textContent).toBe('ready')

    rerender(<Probe client={client} active stops={otherStops} />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150)
    })
    expect(client).toHaveBeenCalledTimes(3)
    expect(vi.mocked(client).mock.calls[2]?.[0]).toEqual(otherStops)
  })

  it('aborts an in-flight request and removes its visibility listener on unmount', async () => {
    vi.useFakeTimers()
    const requestSignals: AbortSignal[] = []
    const client: StopsArrivalLoader = vi.fn((_requestedStops, signal) => {
      requestSignals.push(signal)
      return new Promise<ShuttleArrivalSnapshot>(() => undefined)
    })
    const removeListener = vi.spyOn(document, 'removeEventListener')
    const removeWindowListener = vi.spyOn(window, 'removeEventListener')
    const { unmount } = render(<Probe client={client} active />)
    await act(async () => undefined)

    expect(client).toHaveBeenCalledOnce()
    expect(requestSignals[0]?.aborted).toBe(false)

    unmount()

    expect(requestSignals[0]?.aborted).toBe(true)
    expect(removeListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    expect(removeListener).toHaveBeenCalledWith('resume', expect.any(Function))
    expect(removeWindowListener).toHaveBeenCalledWith('pageshow', expect.any(Function))
    expect(removeWindowListener).toHaveBeenCalledWith('focus', expect.any(Function))
    expect(vi.getTimerCount()).toBe(0)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(client).toHaveBeenCalledOnce()
  })

  it('clears the scheduled refresh after an arrival snapshot unmounts', async () => {
    vi.useFakeTimers()
    const client: StopsArrivalLoader = vi.fn(async () => snapshot)
    const { unmount } = render(<Probe client={client} active />)
    await act(async () => undefined)

    expect(client).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    unmount()

    expect(vi.getTimerCount()).toBe(0)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(client).toHaveBeenCalledOnce()
  })

  it('publishes an error state when the arrivals interface fails', async () => {
    const client: StopsArrivalLoader = vi.fn(async () => {
        throw new Error('provider unavailable')
      })

    render(<Probe client={client} active />)
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('error'))
  })

  it('asks the loader to bypass the client cache on foreground refreshes and scheduled ticks', async () => {
    vi.useFakeTimers()
    const client = vi.fn<StopsArrivalLoader>(async () => snapshot)
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })

    try {
      render(<Probe client={client} active />)
      await act(async () => undefined)
      expect(client).toHaveBeenCalledOnce()
      expect(client.mock.calls[0]?.[2]).toBeUndefined()

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(client).toHaveBeenCalledTimes(2)
      expect(client.mock.calls[1]?.[2]).toEqual({ bypassCache: true })

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000)
      })
      expect(client).toHaveBeenCalledTimes(3)
      expect(client.mock.calls[2]?.[2]).toEqual({ bypassCache: true })
    } finally {
      if (visibilityDescriptor) {
        Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
      } else {
        Reflect.deleteProperty(document, 'visibilityState')
      }
    }
  })

  it('schedules the next poll from the snapshot nextRefreshAt window', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-30T00:00:20.000Z'))
    const alignedSnapshot: ShuttleArrivalSnapshot = {
      observedAt: '2026-09-30T00:00:00.000Z',
      expiresAt: '2026-09-30T00:00:30.000Z',
      refreshedAt: '2026-09-30T00:00:00.000Z',
      nextRefreshAt: '2026-09-30T00:00:30.000Z',
      stops: { 'STOP-A': {} },
    }
    const nextSnapshot: ShuttleArrivalSnapshot = {
      ...alignedSnapshot,
      observedAt: '2026-09-30T00:00:30.000Z',
      refreshedAt: '2026-09-30T00:00:30.000Z',
      expiresAt: '2026-09-30T00:01:00.000Z',
      nextRefreshAt: '2026-09-30T00:01:00.000Z',
    }
    const client = vi.fn<StopsArrivalLoader>()
      .mockResolvedValueOnce(alignedSnapshot)
      .mockResolvedValue(nextSnapshot)

    render(<Probe client={client} active schedule={getShuttleArrivalPollSchedule} />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_999)
    })
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(client).toHaveBeenCalledTimes(2)
  })

  it('retries briefly while a backend refresh is overdue, then falls back to the interval', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-30T00:00:35.000Z'))
    const overdueSnapshot: ShuttleArrivalSnapshot = {
      observedAt: '2026-09-30T00:00:00.000Z',
      expiresAt: '2026-09-30T00:00:30.000Z',
      refreshedAt: '2026-09-30T00:00:00.000Z',
      nextRefreshAt: '2026-09-30T00:00:30.000Z',
      stops: { 'STOP-A': {} },
    }
    const client = vi.fn<StopsArrivalLoader>(async () => overdueSnapshot)

    render(<Probe client={client} active schedule={getShuttleArrivalPollSchedule} />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_999)
    })
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(client).toHaveBeenCalledTimes(2)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })
    expect(client).toHaveBeenCalledTimes(3)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })
    expect(client).toHaveBeenCalledTimes(3)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(27_999)
    })
    expect(client).toHaveBeenCalledTimes(3)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(client).toHaveBeenCalledTimes(4)
  })

  it('schedules public bus polls from the server TTL regardless of client clock skew', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2030-06-01T00:00:00.000Z'))
    const providerErrorSnapshot: PublicBusArrivalSnapshot = {
      source: 'lta-datamall',
      observedAt: '2026-09-30T00:00:00.000Z',
      refreshedAt: '2026-09-30T00:00:00.000Z',
      expiresAt: '2026-09-30T00:00:10.000Z',
      stops: {
        'STOP-A': {
          observedAt: '2026-09-30T00:00:00.000Z',
          expiresAt: '2026-09-30T00:00:10.000Z',
          services: {},
        },
      },
    }
    const client = vi.fn<StopsArrivalLoader<PublicBusArrivalSnapshot>>(async () => providerErrorSnapshot)

    render(<PublicBusProbe client={client} />)
    await act(async () => undefined)
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_999)
    })
    expect(client).toHaveBeenCalledOnce()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(client).toHaveBeenCalledTimes(2)
  })

  it('pauses timer-scheduled polls while hidden and reloads when the page returns', async () => {
    vi.useFakeTimers()
    const client = vi.fn<StopsArrivalLoader>(async () => snapshot)
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })

    try {
      render(<Probe client={client} active />)
      await act(async () => undefined)
      expect(client).toHaveBeenCalledOnce()

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000)
      })
      expect(client).toHaveBeenCalledOnce()

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(client).toHaveBeenCalledTimes(2)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000)
      })
      expect(client).toHaveBeenCalledTimes(3)
    } finally {
      if (visibilityDescriptor) {
        Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
      } else {
        Reflect.deleteProperty(document, 'visibilityState')
      }
    }
  })

  it('ignores a focus event right after a completed foreground refresh', async () => {
    vi.useFakeTimers()
    const client = vi.fn<StopsArrivalLoader>(async () => snapshot)
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })

    try {
      render(<Probe client={client} active />)
      await act(async () => undefined)
      expect(client).toHaveBeenCalledOnce()

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(client).toHaveBeenCalledTimes(2)

      await act(async () => {
        window.dispatchEvent(new Event('focus'))
      })
      expect(client).toHaveBeenCalledTimes(2)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000)
      })
      expect(client).toHaveBeenCalledTimes(3)
    } finally {
      if (visibilityDescriptor) {
        Object.defineProperty(document, 'visibilityState', visibilityDescriptor)
      } else {
        Reflect.deleteProperty(document, 'visibilityState')
      }
    }
  })
})
