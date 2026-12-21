// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReminderState } from '../../../domain/push/push-notifications'
import type { StopDetailsModel } from '../data/stop-details-model.ts'
import { StopDetails } from './stop-details.tsx'

afterEach(cleanup)

const stop: StopDetailsModel = {
  reminderRoutes: [],
  id: 'SR7',
  longName: 'University Hall',
  oppositeStop: null,
  publicServices: [],
  departures: [],
  scheduledDepartures: [],
  live: false,
  pollState: 'idle',
  liveArrivalMessage: null,
}

function renderStopDetails(
  backLabel?: string,
  onBackToStops = vi.fn(),
  model: StopDetailsModel = stop,
  reminder: ReminderState | null = null,
) {
  return render(
    <StopDetails
      stop={model}
      favorite={false}
      liveArrivalMessage={null}
      reminder={reminder}
      backLabel={backLabel}
      onBackToStops={onBackToStops}
      onSelectOppositeStop={vi.fn()}
      onSelectRoute={vi.fn()}
      onNavigateToStop={vi.fn()}
      onToggleFavorite={vi.fn()}
    />,
  )
}

describe('StopDetails Back button', () => {
  it('defaults to "Back to stops" when no label is supplied', () => {
    renderStopDetails()

    expect(screen.getByRole('button', { name: 'Back to stops' })).toBeTruthy()
  })

  it('uses the supplied label and still calls onBackToStops', async () => {
    const user = userEvent.setup()
    const onBackToStops = vi.fn()
    renderStopDetails('Back to Find venue', onBackToStops)

    expect(screen.queryByRole('button', { name: 'Back to stops' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Back to Find venue' }))

    expect(onBackToStops).toHaveBeenCalledOnce()
  })
})

describe('StopDetails live status pill', () => {
  it('passes the originating stop ID when an internal route pill is selected', async () => {
    const user = userEvent.setup()
    const onSelectRoute = vi.fn()
    render(
      <StopDetails
        stop={{
          ...stop,
          departures: [{
            routeId: 'A1',
            routeName: 'A1',
            routeColor: '#0b7258',
            load: 'unknown',
            timings: ['Arr', '8m', '17m'],
          }],
        }}
        favorite={false}
        liveArrivalMessage={null}
        onBackToStops={vi.fn()}
        onSelectOppositeStop={vi.fn()}
        onSelectRoute={onSelectRoute}
        onNavigateToStop={vi.fn()}
        onToggleFavorite={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'View A1 route details' }))

    expect(onSelectRoute).toHaveBeenCalledExactlyOnceWith('A1', 'SR7')
  })

  it('shows no pill when there are no live times', () => {
    renderStopDetails()

    expect(screen.queryByText('LIVE')).toBeNull()
    expect(screen.queryByText('RETRYING')).toBeNull()
  })

  it('shows a pulsing LIVE pill while a refresh is in flight', () => {
    renderStopDetails(undefined, vi.fn(), { ...stop, live: true, pollState: 'refreshing' })

    const pill = screen.getByText('LIVE')
    expect(pill.getAttribute('data-tone')).toBe('success')
    expect(pill.getAttribute('data-pulse')).toBe('true')
  })

  it('shows a red RETRYING pill when polling keeps failing', () => {
    renderStopDetails(undefined, vi.fn(), { ...stop, live: true, pollState: 'failing' })

    const pill = screen.getByText('RETRYING')
    expect(pill.getAttribute('data-tone')).toBe('error')
    expect(screen.queryByText('LIVE')).toBeNull()
  })
})

describe('StopDetails reminder control', () => {
  const reminder = (overrides: Partial<ReminderState> = {}): ReminderState => ({
    availability: 'available',
    permission: 'default',
    watchedRouteId: null,
    watchedLeadTimeSeconds: null,
    watchedExpiresAt: null,
    busy: false,
    errorMessage: '',
    enable: vi.fn(),
    disable: vi.fn(),
    ...overrides,
  })

  it('is absent when app composition supplies no push capability', () => {
    renderStopDetails()

    expect(screen.queryByText('Arrival reminder')).toBeNull()
    expect(screen.queryByRole('button', { name: /Remind me/ })).toBeNull()
  })

  it('offers canonical routes even while live arrivals are unavailable', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    renderStopDetails(undefined, vi.fn(), {
      ...stop,
      reminderRoutes: [
        { routeId: 'A1', routeName: 'A1', routeColor: '#0b7258' },
        { routeId: 'D2', routeName: 'D2', routeColor: '#6e1d72' },
      ],
      liveArrivalMessage: 'Live times unavailable',
    }, reminder({ enable }))

    // One route choice per route even though the same route can appear in both lists.
    await user.click(screen.getByRole('button', { name: 'Choose reminder route' }))
    await user.click(screen.getByRole('button', { name: 'Remind me for route D2' }))
    await user.click(screen.getByRole('button', { name: /Remind me before route D2/ }))

    // The default two-minute lead time travels with the route, never one without the other.
    expect(enable).toHaveBeenCalledWith('D2', 120)
  })
})
