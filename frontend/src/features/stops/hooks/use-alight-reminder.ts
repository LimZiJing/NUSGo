import { useCallback, useEffect, useRef, useState } from 'react'
import type { PushReminderLeadTimeSeconds } from '@nusgo/shared/push/reminders'
import {
  PushSubscriptionError,
  PUSH_PREFERENCE_CHANGED_EVENT,
  type PushNotificationService,
  type ReminderPreference,
  type ReminderState,
} from '../../../domain/push/push-notifications'

/** Action errors stay visible briefly, then clear so the control returns to its resting state. */
export const REMINDER_ERROR_VISIBLE_MS = 6000

const ERROR_MESSAGES: Record<string, string> = {
  'not-installed': 'Install NUSGo to enable reminders.',
  'not-configured': 'Reminders unavailable right now.',
  'invalid-subscription': 'Couldn’t update reminders. Try again.',
}

function errorMessageFor(error: unknown): string {
  const key = error instanceof PushSubscriptionError ? error.message : ''
  return ERROR_MESSAGES[key] ?? 'Couldn’t update reminders. Try again.'
}

/**
 * Owns one stop's "remind me" control.
 *
 * Saved preferences and browser capability are refreshed on focus, storage changes and shared
 * subscription changes, so key rotation cannot leave a mounted control watching a dead endpoint.
 * Permission is requested only inside `enable`, which the control calls from the user's tap.
 *
 * A saved watch that has passed the server's expiry is treated as gone: the server has already
 * removed it, so the control must not offer to stop a reminder that can never fire.
 */
export function useAlightReminder(
  service: PushNotificationService,
  stopId: string | null,
  now: () => number = Date.now,
): ReminderState {
  const [environment, setEnvironment] = useState(service.getEnvironment)
  const [preference, setPreference] = useState<ReminderPreference | null>(service.readReminder)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearErrorTimer = useCallback(() => {
    if (errorTimerRef.current !== null) {
      clearTimeout(errorTimerRef.current)
      errorTimerRef.current = null
    }
  }, [])

  const clearError = useCallback(() => {
    clearErrorTimer()
    setErrorMessage('')
  }, [clearErrorTimer])

  const showError = useCallback((message: string) => {
    clearErrorTimer()
    setErrorMessage(message)
    errorTimerRef.current = setTimeout(() => {
      errorTimerRef.current = null
      setErrorMessage('')
    }, REMINDER_ERROR_VISIBLE_MS)
  }, [clearErrorTimer])

  useEffect(() => () => clearErrorTimer(), [clearErrorTimer])

  useEffect(() => {
    const refresh = (): void => {
      setEnvironment(service.getEnvironment())
      setPreference(service.readReminder())
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener(PUSH_PREFERENCE_CHANGED_EVENT, refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener(PUSH_PREFERENCE_CHANGED_EVENT, refresh)
    }
  }, [service])

  const enable = useCallback((routeId: string, leadTimeSeconds: PushReminderLeadTimeSeconds): void => {
    if (!stopId) return
    setBusy(true)
    clearError()
    void service.enableReminder({ stopId, routeId, leadTimeSeconds })
      .then((result) => {
        setPreference(result.preference)
        // A refusal leaves the answer unchanged, but the button must stop claiming it worked.
        if (result.permission !== 'granted') {
          showError('Notifications blocked — no reminder saved.')
        }
        setEnvironment(service.getEnvironment())
      })
      .catch((error: unknown) => showError(errorMessageFor(error)))
      .finally(() => setBusy(false))
  }, [service, stopId, clearError, showError])

  const disable = useCallback((): void => {
    setBusy(true)
    clearError()
    void service.disableReminder()
      .then((next) => setPreference(next))
      .catch((error: unknown) => showError(errorMessageFor(error)))
      .finally(() => {
        setEnvironment(service.getEnvironment())
        setBusy(false)
      })
  }, [service, clearError, showError])

  // Only a reminder for *this* stop counts as watched; a reminder saved elsewhere stays untouched
  // in storage and is replaced only when the rider asks for this stop instead.
  const activePreference = preference && (preference.expiresAt === null || Date.parse(preference.expiresAt) > now())
    ? preference
    : null
  const watchedRouteId = stopId && activePreference?.stopId === stopId ? activePreference.routeId : null
  const watching = environment.permission === 'granted' ? watchedRouteId : null

  return {
    availability: environment.availability,
    permission: environment.permission,
    // A stored reminder only means "watching" while the browser still permits notifications.
    watchedRouteId: watching,
    watchedLeadTimeSeconds: watching ? activePreference?.leadTimeSeconds ?? null : null,
    watchedExpiresAt: watching ? activePreference?.expiresAt ?? null : null,
    busy,
    errorMessage,
    enable,
    disable,
  }
}
