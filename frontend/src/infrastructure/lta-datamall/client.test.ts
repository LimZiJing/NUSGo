import { describe, expect, it, vi } from 'vitest'
import { createPublicBusArrivalClient } from './client'

describe('createPublicBusArrivalClient', () => {
  it('preserves a validated next service start from LTA arrivals', async () => {
    const nextStartAt = '2026-01-01T07:00:00+08:00'
    const client = createPublicBusArrivalClient({
      fetcher: async () => new Response(JSON.stringify({
        source: 'lta-datamall',
        observedAt: '2026-01-01T05:00:00+08:00',
        refreshedAt: '2026-01-01T05:00:00+08:00',
        expiresAt: '2026-01-01T05:01:00+08:00',
        stops: {
          'KR-MRT': {
            observedAt: '2026-01-01T05:00:00+08:00',
            expiresAt: '2026-01-01T05:01:00+08:00',
            services: {
              '151': { status: 'not-in-operation', arrivals: [], nextStartAt },
            },
          },
        },
      }), { status: 200 }),
      now: () => Date.parse('2026-01-01T05:00:00+08:00'),
    })

    const snapshot = await client.getArrivals(
      [{ stopId: 'KR-MRT', stopName: 'Kent Ridge MRT' }],
      new AbortController().signal,
    )

    expect(snapshot.stops['KR-MRT']?.services['151']?.nextStartAt).toBe(nextStartAt)
  })

  it('rejects an invalid next service start timestamp', async () => {
    const client = createPublicBusArrivalClient({
      fetcher: async () => new Response(JSON.stringify({
        source: 'lta-datamall',
        observedAt: '2026-01-01T05:00:00+08:00',
        refreshedAt: '2026-01-01T05:00:00+08:00',
        expiresAt: '2026-01-01T05:01:00+08:00',
        stops: {
          'KR-MRT': {
            observedAt: '2026-01-01T05:00:00+08:00',
            expiresAt: '2026-01-01T05:01:00+08:00',
            services: {
              '151': { status: 'not-in-operation', arrivals: [], nextStartAt: 'tomorrow at 5:30 AM' },
            },
          },
        },
      }), { status: 200 }),
      now: () => Date.parse('2026-01-01T05:00:00+08:00'),
    })

    await expect(client.getArrivals(
      [{ stopId: 'KR-MRT', stopName: 'Kent Ridge MRT' }],
      new AbortController().signal,
    )).rejects.toThrow('Live public bus arrival data could not be fetched')
  })

  it('requests arrivals from the configured API origin', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({
      source: 'lta-datamall',
      observedAt: '2026-09-23T13:48:26+08:00',
      refreshedAt: '2026-09-23T13:48:26+08:00',
      expiresAt: '2026-09-23T13:49:26+08:00',
      stops: {
        'KR-MRT': {
          observedAt: '2026-09-23T13:48:26+08:00',
          expiresAt: '2026-09-23T13:49:26+08:00',
          services: {},
        },
      },
    }), { status: 200 }))
    const client = createPublicBusArrivalClient({
      apiOrigin: 'https://api.example.test',
      fetcher,
      now: () => Date.parse('2026-09-23T13:48:30+08:00'),
    })

    await client.getArrivals(
      [{ stopId: 'KR-MRT', stopName: 'Kent Ridge MRT' }],
      new AbortController().signal,
    )

    const requestUrl = new URL(String(fetcher.mock.calls[0]?.[0]))
    expect(requestUrl.origin).toBe('https://api.example.test')
    expect(requestUrl.pathname).toBe('/api/public-bus-arrivals')
    expect(JSON.parse(requestUrl.searchParams.get('stops') ?? '')).toEqual([
      { stopId: 'KR-MRT', stopName: 'Kent Ridge MRT' },
    ])
  })

  it('retries after a shared request is aborted while a second caller is waiting', async () => {
    const firstController = new AbortController()
    const fetcher = vi.fn<typeof fetch>()
      .mockImplementationOnce((_input, init) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The request was aborted', 'AbortError'))
        }, { once: true })
      }))
      .mockImplementationOnce(async () => new Response(JSON.stringify({
        source: 'lta-datamall',
        observedAt: '2026-01-01T05:00:00+08:00',
        refreshedAt: '2026-01-01T05:00:00+08:00',
        expiresAt: '2026-01-01T05:01:00+08:00',
        stops: {
          'KR-MRT': {
            observedAt: '2026-01-01T05:00:00+08:00',
            expiresAt: '2026-01-01T05:01:00+08:00',
            services: {},
          },
        },
      }), { status: 200 }))
    const client = createPublicBusArrivalClient({
      fetcher,
      now: () => Date.parse('2026-01-01T05:00:10+08:00'),
    })
    const stop = [{ stopId: 'KR-MRT', stopName: 'Kent Ridge MRT' }]

    const firstRequest = client.getArrivals(stop, firstController.signal)
    const firstRejection = expect(firstRequest).rejects.toMatchObject({ name: 'AbortError' })
    const resumedRequest = client.getArrivals(stop, new AbortController().signal)
    firstController.abort()

    await firstRejection
    const result = await resumedRequest

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(result.stops['KR-MRT']).toBeDefined()
  })

  it('keeps a short per-stop expiry when merging against a longer-lived stop', async () => {
    const t0 = Date.parse('2026-01-01T05:00:00+08:00')
    let now = t0
    const iso = (ms: number): string => new Date(ms).toISOString()
    const expiringAt = (stopId: string, atMs: number): number => atMs + (stopId === 'A' ? 10_000 : 30_000)
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const requested = JSON.parse(
        new URL(String(input), 'http://localhost').searchParams.get('stops') ?? '[]',
      ) as { stopId: string }[]
      const stops = Object.fromEntries(requested.map(({ stopId }) => [stopId, {
        observedAt: iso(now),
        expiresAt: iso(expiringAt(stopId, now)),
        services: {},
      }]))
      return new Response(JSON.stringify({
        source: 'lta-datamall',
        observedAt: iso(now),
        refreshedAt: iso(now),
        expiresAt: iso(Math.min(...requested.map(({ stopId }) => expiringAt(stopId, now)))),
        stops,
      }), { status: 200 })
    })
    const client = createPublicBusArrivalClient({ fetcher, now: () => now })
    const signal = new AbortController().signal
    const stopA = { stopId: 'A', stopName: 'Stop A' }
    const stopB = { stopId: 'B', stopName: 'Stop B' }

    await client.getArrivals([stopA], signal)
    now += 1_000
    await client.getArrivals([stopB], signal)
    expect(fetcher).toHaveBeenCalledTimes(2)

    now += 4_000
    await client.getArrivals([stopA, stopB], signal)
    expect(fetcher).toHaveBeenCalledTimes(2)

    now += 6_000
    await client.getArrivals([stopB], signal)
    expect(fetcher).toHaveBeenCalledTimes(2)

    await client.getArrivals([stopA, stopB], signal)
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it('derives subset snapshot timestamps from the requested stops', async () => {
    const t0 = Date.parse('2026-01-01T05:00:00+08:00')
    let now = t0
    const iso = (ms: number): string => new Date(ms).toISOString()
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const requested = JSON.parse(
        new URL(String(input), 'http://localhost').searchParams.get('stops') ?? '[]',
      ) as { stopId: string }[]
      const stops = Object.fromEntries(requested.map(({ stopId }) => [stopId, {
        observedAt: iso(now),
        expiresAt: iso(now + 30_000),
        services: {},
      }]))
      return new Response(JSON.stringify({
        source: 'lta-datamall',
        observedAt: iso(now),
        refreshedAt: iso(now),
        expiresAt: iso(now + 30_000),
        stops,
      }), { status: 200 })
    })
    const client = createPublicBusArrivalClient({ fetcher, now: () => now })
    const signal = new AbortController().signal
    const stopA = { stopId: 'A', stopName: 'Stop A' }
    const stopB = { stopId: 'B', stopName: 'Stop B' }

    await client.getArrivals([stopA], signal)
    now += 1_000
    await client.getArrivals([stopB], signal)
    now += 1_000
    const both = await client.getArrivals([stopA, stopB], signal)

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(Object.keys(both.stops).sort()).toEqual(['A', 'B'])
    expect(both.observedAt).toBe(iso(t0))
    expect(both.expiresAt).toBe(iso(t0 + 30_000))
  })
})
