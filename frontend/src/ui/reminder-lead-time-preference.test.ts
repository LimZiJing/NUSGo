// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest'
import {
  REMINDER_LEAD_TIME_PREFERENCE_STORAGE_KEY,
  readReminderLeadTimePreference,
  saveReminderLeadTimePreference,
} from './reminder-lead-time-preference'

describe('reminder lead time preference', () => {
  beforeEach(() => window.localStorage.clear())

  it('defaults to two minutes when storage is missing or invalid', () => {
    expect(readReminderLeadTimePreference()).toBe(120)

    window.localStorage.setItem(REMINDER_LEAD_TIME_PREFERENCE_STORAGE_KEY, '999')
    expect(readReminderLeadTimePreference()).toBe(120)
  })

  it('restores and saves a valid preference', () => {
    window.localStorage.setItem(REMINDER_LEAD_TIME_PREFERENCE_STORAGE_KEY, '180')
    expect(readReminderLeadTimePreference()).toBe(180)

    saveReminderLeadTimePreference(60)
    expect(readReminderLeadTimePreference()).toBe(60)
  })
})
