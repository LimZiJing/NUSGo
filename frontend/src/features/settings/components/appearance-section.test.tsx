// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_CATALOG } from '../../../ui/themes/catalog'
import { AppearanceSection } from './appearance-section'

afterEach(cleanup)

const THEME_LABELS = ['System', 'Light', 'Dark', 'NUS', 'Matcha', 'Sakura'] as const

describe('Appearance settings', () => {
  it('offers one Theme select with all six choices and keeps minute format separate', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onMinuteFormatChange = vi.fn()
    render(
      <AppearanceSection
        preference="system"
        onChange={onChange}
        minuteFormat="prime"
        onMinuteFormatChange={onMinuteFormatChange}
      />,
    )

    const trigger = screen.getByRole('button', { name: /Theme System/ })
    expect(trigger.getAttribute('data-size')).toBe('lg')
    expect(screen.queryByRole('button', { name: 'Light' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Dark' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Minute format' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '12 minutes shown as 12′' }).getAttribute('aria-pressed')).toBe('true')

    expect(screen.queryByRole('listbox')).toBeNull()
    await user.click(trigger)
    const listbox = screen.getByRole('listbox', { name: 'Theme' })
    const options = screen.getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([...THEME_LABELS])
    expect(listbox.querySelectorAll('[role="option"]')).toHaveLength(THEME_LABELS.length)
    expect(screen.getByRole('option', { name: 'System' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'System' }).querySelector('.select-option-check')).toBeTruthy()

    await user.click(screen.getByRole('option', { name: 'NUS' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('nus')

    await user.click(screen.getByRole('button', { name: '12 minutes shown as 12 min' }))
    expect(onMinuteFormatChange).toHaveBeenCalledExactlyOnceWith('min')
  })

  it('shows the selected palette swatch in the trigger and list', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <AppearanceSection
        preference="matcha"
        onChange={onChange}
        minuteFormat="prime"
        onMinuteFormatChange={() => undefined}
      />,
    )

    const trigger = screen.getByRole('button', { name: /Theme Matcha/ })
    expect(trigger.querySelector('[data-theme-choice="matcha"]')).toBeTruthy()

    await user.click(trigger)
    expect(screen.getByRole('option', { name: 'Matcha' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Matcha' }).querySelector('[data-theme-choice="matcha"]')).toBeTruthy()
  })

  it.each([
    { id: 'system', label: 'System' },
    ...THEME_CATALOG.map(({ id, label }) => ({ id, label })),
  ])('selects $label from the Theme select', async ({ id, label }) => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <AppearanceSection
        preference={id === 'system' ? 'light' : 'system'}
        onChange={onChange}
        minuteFormat="prime"
        onMinuteFormatChange={() => undefined}
      />,
    )

    await user.click(screen.getByRole('button', { name: /^Theme / }))
    await user.click(screen.getByRole('option', { name: label }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(id)
  })
})
