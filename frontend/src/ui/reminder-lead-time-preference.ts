import {
  DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS,
  PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS,
  type PushReminderLeadTimeSeconds,
} from '@nusgo/shared/push/reminders'

export const REMINDER_LEAD_TIME_PREFERENCE_STORAGE_KEY = 'navus:reminder-lead-time:v1'

function isReminderLeadTime(value: unknown): value is PushReminderLeadTimeSeconds {
  return (PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS as readonly unknown[]).includes(value)
}

export function readReminderLeadTimePreference(): PushReminderLeadTimeSeconds {
  try {
    const stored = window.localStorage.getItem(REMINDER_LEAD_TIME_PREFERENCE_STORAGE_KEY)
    const seconds = stored === null ? Number.NaN : Number(stored)
    return isReminderLeadTime(seconds) ? seconds : DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS
  } catch {
    return DEFAULT_PUSH_REMINDER_LEAD_TIME_SECONDS
  }
}

export function saveReminderLeadTimePreference(preference: PushReminderLeadTimeSeconds): void {
  try {
    window.localStorage.setItem(REMINDER_LEAD_TIME_PREFERENCE_STORAGE_KEY, String(preference))
  } catch {
    // The selection still applies for this session when browser storage is unavailable.
  }
}
