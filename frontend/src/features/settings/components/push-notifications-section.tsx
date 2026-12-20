import type { ReactNode } from 'react'
import { Button } from '../../../ui/button'
import { BellIcon, BellOffIcon, BellRingIcon } from '../../../ui/icons'
import type { PushAvailability, PushPermission } from '../../../domain/push/push-notifications'

interface PushNotificationsSectionProps {
  readonly availability: PushAvailability
  readonly permission: PushPermission
  readonly enabled: boolean
  readonly busy: boolean
  readonly errorMessage: string
  readonly onEnable: () => void
  readonly onDisable: () => void
}

function statusCopy(
  availability: PushAvailability,
  permission: PushPermission,
  enabled: boolean,
): { title: string; detail: string; icon: ReactNode } {
  if (availability === 'needs-home-screen') {
    return {
      title: 'Add NUSGo to Home Screen',
      detail: 'Safari Share → Add to Home Screen',
      icon: <BellIcon size={18} />,
    }
  }
  if (availability === 'unsupported') {
    return {
      title: 'Notifications unavailable',
      detail: 'Not available in this browser.',
      icon: <BellOffIcon size={18} />,
    }
  }
  if (permission === 'denied') {
    return {
      title: 'Notifications blocked',
      detail: 'Allow them in browser settings.',
      icon: <BellOffIcon size={18} />,
    }
  }
  return {
    title: 'Bus alerts',
    detail: 'Delays, pauses and NUS notices',
    icon: enabled ? <BellRingIcon size={18} /> : <BellIcon size={18} />,
  }
}

/**
 * Settings control for web push.
 *
 * Permission is requested from the button handler, never on render. The compact summary keeps
 * the alert scope visible without a paragraph, and the always-mounted alert region reports errors.
 */
export function PushNotificationsSection({
  availability,
  permission,
  enabled,
  busy,
  errorMessage,
  onEnable,
  onDisable,
}: PushNotificationsSectionProps) {
  const copy = statusCopy(availability, permission, enabled)
  const canToggle = availability === 'available' && permission !== 'denied'

  return (
    <div className="settings-push">
      <div className="settings-push-summary">
        <span className="menu-icon-tile settings-push-icon" aria-hidden="true">
          {copy.icon}
        </span>
        <div className="settings-push-copy">
          <p className="settings-push-title">{copy.title}</p>
          <p className="settings-push-description" id="settings-push-description">{copy.detail}</p>
        </div>
      </div>
      {canToggle && (
        <Button
          className="settings-push-action"
          label={busy ? 'Working' : enabled ? 'Turn off notifications' : 'Enable notifications'}
          variant={enabled ? 'secondary' : 'primary'}
          size="lg"
          icon={enabled ? <BellOffIcon size={16} /> : <BellIcon size={16} />}
          disabled={busy}
          busy={busy}
          ariaDescribedBy="settings-push-description"
          onClick={enabled ? onDisable : onEnable}
        />
      )}
      {/*
        The live region stays mounted and starts empty. A region that only appears together with
        its text is often not announced, because screen readers miss the element being inserted.
      */}
      <p className="settings-push-error" role="alert">{errorMessage}</p>
    </div>
  )
}
