// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReminderState } from '../../../domain/push/push-notifications'
import type { PushReminderLeadTimeSeconds } from '@nusgo/shared/push/reminders'
import { AlightReminderControl } from './alight-reminder-control'

afterEach(cleanup)

const routes = [
  { routeId: 'A1', routeName: 'A1', routeColor: '#123456' },
  { routeId: 'D1', routeName: 'D1', routeColor: '#654321' },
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

function renderControl(reminder: ReminderState = reminderState(), leadTimeSeconds: PushReminderLeadTimeSeconds = 120) {
  return render(
    <AlightReminderControl
      stopId="COM3"
      routes={routes}
      reminder={reminder}
      leadTimeSeconds={leadTimeSeconds}
    />,
  )
}

describe('AlightReminderControl', () => {
  it('shows one bell action and a short accessible promise instead of a summary block', () => {
    renderControl()

    const button = screen.getByRole('button', { name: 'Remind me: choose a route' })
    const description = document.getElementById(button.getAttribute('aria-describedby') ?? '')
    expect(description?.textContent).toBe('One alert, 2 minutes before arrival.')
    expect(button.getAttribute('data-variant')).toBe('secondary')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('aria-controls')).toBe('stop-reminder-options-COM3')
    expect(screen.queryByRole('button', { name: 'Choose reminder route' })).toBeNull()
    expect(screen.queryByText('Arrival reminder')).toBeNull()
    expect(screen.queryByText('Live ETA · one alert')).toBeNull()
    expect(document.querySelector('.stop-reminder-icon')).toBeNull()
  })

  it('uses the lead time chosen in Settings when enabling a reminder', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    renderControl(reminderState({ enable }), 180)

    await user.click(screen.getByRole('button', { name: 'Remind me: choose a route' }))
    expect(enable).not.toHaveBeenCalled()
    expect(screen.getByText('Alert me 3 minutes before:')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Remind me for route A1' }))

    expect(enable).toHaveBeenCalledWith('A1', 180)
    expect(document.getElementById('stop-reminder-description-COM3')?.textContent)
      .toBe('One alert, 3 minutes before arrival.')
  })

  it('offers route chips in a popover when the stop serves more than one route', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    renderControl(reminderState({ enable }))

    await user.click(screen.getByRole('button', { name: 'Remind me: choose a route' }))
    expect(screen.getByRole('button', { name: 'Remind me: choose a route' }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Alert me 2 minutes before:')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Remind me for route D1' }))

    expect(enable).toHaveBeenCalledExactlyOnceWith('D1', 120)
    expect(screen.queryByRole('dialog', { name: 'Reminder route' })).toBeNull()
    expect(document.querySelector('.stop-reminder-options-popup')).toBeNull()
    expect(screen.getByRole('button', { name: 'Remind me: choose a route' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('hides route options for a stop with a single route and enables it directly', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    render(
      <AlightReminderControl
        stopId="COM3"
        routes={[{ routeId: 'D1', routeName: 'D1', routeColor: '#654321' }]}
        reminder={reminderState({ enable })}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Choose reminder route' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remind me: choose a route' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Remind me before route D1 arrives' }))

    expect(enable).toHaveBeenCalledExactlyOnceWith('D1', 120)
  })

  it('keeps a single control to cancel an active watch', async () => {
    const user = userEvent.setup()
    const disable = vi.fn()
    renderControl(reminderState({
      permission: 'granted',
      watchedRouteId: 'D1',
      watchedLeadTimeSeconds: 60,
      watchedExpiresAt: '2026-11-06T12:05:00.000Z',
      disable,
    }))

    const button = screen.getByRole('button', { name: 'Stop reminder for route D1' })
    expect(button.textContent).toBe('Reminding · D1')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(document.getElementById('stop-reminder-description-COM3')?.textContent)
      .toBe('Reminding for route D1. One alert, 1 minute before arrival.')
    expect(screen.queryByRole('button', { name: 'Choose reminder route' })).toBeNull()
    await user.click(button)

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

    expect(screen.getByRole('button', { name: 'Stop reminder for route Z9' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Choose reminder route' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Stop reminder for route Z9' }))

    expect(disable).toHaveBeenCalledOnce()
  })

  it('shows the short Home Screen instruction on iOS instead of offering controls', () => {
    renderControl(reminderState({ availability: 'needs-home-screen' }))

    expect(screen.getByText('Add to Home Screen')).toBeTruthy()
    expect(screen.getByText('Safari Share → Add to Home Screen')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the blocked status and next step when permission was denied', () => {
    renderControl(reminderState({
      permission: 'denied',
      errorMessage: 'Notifications blocked — no reminder saved.',
    }))

    expect(screen.getByText('Notifications are off')).toBeTruthy()
    expect(screen.getByText('Turn them on in browser settings.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Remind me/ })).toBeNull()
    // The persistent alert announces the failed change beside the blocked notice.
    expect(screen.getByRole('alert').textContent).toBe('Notifications blocked — no reminder saved.')
    const notice = document.querySelector('.stop-reminder--status')
    expect(notice?.querySelector('.stop-reminder-error')).toBeNull()
    // A setting the rider chose is not an error, so the notice must not borrow the red banner.
    expect(notice?.classList.contains('recipe-error-banner')).toBe(false)
    expect(notice?.querySelector('.visually-hidden')).toBeNull()
  })

  it('keeps focus on the same bell after choosing a route chip enables the reminder', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    const { rerender } = renderControl(reminderState({ enable }))
    const button = screen.getByRole('button', { name: 'Remind me: choose a route' })

    await user.click(button)
    await user.click(screen.getByRole('button', { name: 'Remind me for route A1' }))
    expect(enable).toHaveBeenCalledExactlyOnceWith('A1', 120)
    expect(document.activeElement).toBe(button)

    rerender(
      <AlightReminderControl
        stopId="COM3"
        routes={routes}
        reminder={reminderState({
          enable,
          permission: 'granted',
          watchedRouteId: 'A1',
          watchedLeadTimeSeconds: 120,
        })}
      />,
    )
    const activeButton = screen.getByRole('button', { name: 'Stop reminder for route A1' })
    expect(activeButton).toBe(button)
    expect(document.activeElement).toBe(button)
  })

  it('keeps the alert region mounted and focuses the blocked banner when permission is refused', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    const { rerender } = renderControl(reminderState({ enable }))
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('')

    await user.click(screen.getByRole('button', { name: 'Remind me: choose a route' }))
    await user.click(screen.getByRole('button', { name: 'Remind me for route A1' }))
    rerender(
      <AlightReminderControl
        stopId="COM3"
        routes={routes}
        reminder={reminderState({
          enable,
          permission: 'denied',
          errorMessage: 'Notifications blocked — no reminder saved.',
        })}
      />,
    )

    expect(screen.getByText('Notifications are off')).toBeTruthy()
    expect(screen.getByRole('alert')).toBe(alert)
    expect(alert.textContent).toBe('Notifications blocked — no reminder saved.')
    const banner = document.querySelector<HTMLElement>('.stop-reminder--status')
    expect(banner).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(banner))
  })

  it('keeps the bell focusable but inert while a change is in flight', async () => {
    const user = userEvent.setup()
    const enable = vi.fn()
    renderControl(reminderState({ enable, busy: true }))

    const button = screen.getByRole('button', { name: 'Remind me: choose a route' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect((button as HTMLButtonElement).disabled).toBe(false)
    button.focus()
    await user.keyboard('{Enter}')

    expect(enable).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(button)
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

  it('fills the same alert region when a change fails, without hiding the bell action', () => {
    const { rerender } = renderControl()

    rerender(
      <AlightReminderControl
        stopId="COM3"
        routes={routes}
        reminder={reminderState({ errorMessage: 'The reminder could not be changed. Try again.' })}
      />,
    )

    expect(screen.getByRole('alert').textContent).toBe('The reminder could not be changed. Try again.')
    expect(screen.getByRole('alert').querySelector('svg')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remind me: choose a route' })).toBeTruthy()
  })
})
