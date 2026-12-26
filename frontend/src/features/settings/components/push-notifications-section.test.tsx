// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PushNotificationsSection } from './push-notifications-section'

afterEach(cleanup)

const defaults = {
  availability: 'available' as const,
  permission: 'default' as const,
  enabled: false,
  busy: false,
  errorMessage: '',
  onEnable: () => undefined,
  onDisable: () => undefined,
}

describe('PushNotificationsSection', () => {
  it('shows a compact bus alert summary and icon enable action without a paragraph', () => {
    render(<PushNotificationsSection {...defaults} />)

    expect(screen.getByText('Bus alerts')).toBeTruthy()
    expect(screen.getByText('Delays, pauses and NUS notices')).toBeTruthy()
    const button = screen.getByRole('button', { name: 'Enable notifications' })
    expect(button.querySelector('svg')).not.toBeNull()
    expect(button.getAttribute('aria-describedby')).toBe('settings-push-description')
    expect(document.querySelector('.settings-push-icon svg')).not.toBeNull()
    expect(screen.queryByText(/only asks for permission/)).toBeNull()
    expect(screen.queryByText(/device only/)).toBeNull()
  })

  it('turns notifications off when already enabled', async () => {
    const user = userEvent.setup()
    const onDisable = vi.fn()
    render(
      <PushNotificationsSection {...defaults} permission="granted" enabled onDisable={onDisable} />,
    )

    const button = screen.getByRole('button', { name: 'Turn off notifications' })
    expect(button.querySelector('svg')).not.toBeNull()
    await user.click(button)

    expect(onDisable).toHaveBeenCalledOnce()
  })

  it('shows the short Home Screen instruction on iOS instead of offering a button', () => {
    render(<PushNotificationsSection {...defaults} availability="needs-home-screen" />)

    expect(screen.getByText('Add NUSGo to Home Screen')).toBeTruthy()
    expect(screen.getByText('Safari Share → Add to Home Screen')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows a short unavailable status when push is unsupported', () => {
    render(<PushNotificationsSection {...defaults} availability="unsupported" />)

    expect(screen.getByText('Notifications unavailable')).toBeTruthy()
    expect(screen.getByText('Not available in this browser.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the blocked status and browser-settings next step when permission was denied', () => {
    render(<PushNotificationsSection {...defaults} permission="denied" />)

    expect(screen.getByText('Notifications blocked')).toBeTruthy()
    expect(screen.getByText('Allow them in browser settings.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('announces a failure without hiding the compact summary', () => {
    render(<PushNotificationsSection {...defaults} errorMessage="Couldn’t update notifications. Try again." />)

    expect(screen.getByRole('alert').textContent).toBe('Couldn’t update notifications. Try again.')
    expect(screen.getByText('Bus alerts')).toBeTruthy()
    expect(screen.getByText('Delays, pauses and NUS notices')).toBeTruthy()
  })

  it('keeps an empty live region mounted before any failure, so the first one is announced', () => {
    const view = render(<PushNotificationsSection {...defaults} />)

    // The region must exist and be silent on first render; a region created together with its
    // text is frequently skipped by screen readers.
    const region = screen.getByRole('alert')
    expect(region.textContent).toBe('')
    expect(document.body.contains(region)).toBe(true)

    view.rerender(
      <PushNotificationsSection {...defaults} errorMessage="Couldn’t update notifications. Try again." />,
    )

    // The same element is reused rather than replaced.
    expect(screen.getByRole('alert')).toBe(region)
    expect(region.textContent).toBe('Couldn’t update notifications. Try again.')
  })
})
