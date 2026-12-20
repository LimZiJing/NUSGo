// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReminderState } from '../../../domain/push/push-notifications'
import { AlightReminderControl } from './alight-reminder-control'

afterEach(cleanup)

const routes = [
  { routeId: 'A1', routeName: 'A1' },
  { routeId: 'D1', routeName: 'D1' },
]

function reminderState(overrides: Partial<ReminderState> = {}): ReminderState {
  return {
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
  }
}

function renderControl(reminder: ReminderState = reminderState()) {
  return render(
    <AlightReminderControl
      stopId="COM3"
      routes={routes}
      reminder={reminder}
    />,
  )
}

describe('AlightReminderControl', () => {
  it('shows a compact reminder summary and icon action instead of a paragraph', () => {
    renderControl()

    expect(screen.getByText('Arrival reminder')).toBeTruthy()
    const detail = screen.getByText('Live ETA · one alert')
    expect(screen.getByRole('button', { name: 'Remind me' }).getAttribute('aria-describedby'))
      .toBe(detail.id)
    expect(document.querySelector('.stop-reminder-icon svg')).not.toBeNull()
    expect(screen.queryByText(/approximate live estimates/)).toBeNull()
    expect(screen.queryByText(/lapses/)).toBeNull()
    expect(screen.queryByText(/only asks for permission/)).toBeNull()
  })

  it('shows the two-minute default lead time in the segmented control', () => {
    renderControl()

    const leadTime = screen.getByRole('group', { name: 'Remind before' })
    expect(leadTime.querySelectorAll('button')).toHaveLength(3)
    expect(screen.getByRole('button', { name: '2 minutes before arrival' }).getAttribute('aria-pressed'))
      .toBe('true')
  })

  it('asks for the route and lead time the rider picked', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    renderControl(reminderState({ enable }))

    await user.click(screen.getByRole('button', { name: /Route A1/ }))
    await user.click(screen.getByRole('option', { name: 'D1' }))
    await user.click(screen.getByRole('button', { name: '3 minutes before arrival' }))
    await user.click(screen.getByRole('button', { name: 'Remind me' }))

    expect(enable).toHaveBeenCalledWith('D1', 180)
  })

  it('offers no route choice for a stop with a single route but still offers the lead time', () => {
    render(
      <AlightReminderControl
        stopId="COM3"
        routes={[{ routeId: 'D1', routeName: 'D1' }]}
        reminder={reminderState()}
      />,
    )

    expect(screen.queryByRole('button', { name: /Route D1/ })).toBeNull()
    expect(screen.getByRole('group', { name: 'Remind before' })).toBeTruthy()
  })

  it('turns a watched reminder off with a compact route and lead-time status', async () => {
    const user = userEvent.setup()
    const disable = vi.fn()
    renderControl(reminderState({
      permission: 'granted',
      watchedRouteId: 'D1',
      watchedLeadTimeSeconds: 60,
      watchedExpiresAt: '2026-11-06T12:05:00.000Z',
      disable,
    }))

    expect(screen.getByText('Reminding · D1 · 1 min')).toBeTruthy()
    expect(screen.getByText('Live ETA · one alert')).toBeTruthy()
    // An existing watch is only ever cancelled, so the choices retire with it.
    expect(screen.queryByRole('group', { name: 'Remind before' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Route/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Stop reminder' }))

    expect(disable).toHaveBeenCalledOnce()
  })

  it('still lets a rider cancel a watch whose route is no longer listed', async () => {
    const user = userEvent.setup()
    const disable = vi.fn()
    renderControl(reminderState({
      permission: 'granted',
      watchedRouteId: 'Z9',
      watchedLeadTimeSeconds: 120,
      disable,
    }))

    expect(screen.getByText('Reminding · Z9 · 2 min')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Route/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Stop reminder' }))

    expect(disable).toHaveBeenCalledOnce()
  })

  it('shows the short Home Screen instruction on iOS instead of offering controls', () => {
    renderControl(reminderState({ availability: 'needs-home-screen' }))

    expect(screen.getByText('Add NUSGo to Home Screen')).toBeTruthy()
    expect(screen.getByText('Safari Share → Add to Home Screen')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the blocked status and next step when permission was denied', () => {
    renderControl(reminderState({ permission: 'denied' }))

    expect(screen.getByText('Notifications blocked')).toBeTruthy()
    expect(screen.getByText('Allow them in browser settings.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Remind me/ })).toBeNull()
  })

  it('shows a short unavailable status when reminders are unsupported', () => {
    renderControl(reminderState({ availability: 'unsupported' }))

    expect(screen.getByText('Reminders unavailable')).toBeTruthy()
    expect(screen.getByText('Not available in this browser.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  // The live region must exist, empty, before anything goes wrong; a conditionally mounted alert
  // is not announced by screen readers when it appears.
  it('keeps a silent empty alert region mounted from the first render', () => {
    renderControl()

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('')
  })

  it('fills the same alert region when a change fails, without hiding the summary', () => {
    const { rerender } = renderControl()

    rerender(
      <AlightReminderControl
        stopId="COM3"
        routes={routes}
        reminder={reminderState({ errorMessage: 'The reminder could not be changed. Try again.' })}
      />,
    )

    expect(screen.getByRole('alert').textContent).toBe('The reminder could not be changed. Try again.')
    expect(screen.getByText('Arrival reminder')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remind me' })).toBeTruthy()
  })
})
