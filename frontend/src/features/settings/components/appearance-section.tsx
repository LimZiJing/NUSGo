import type { ReactNode } from 'react'
import type { ThemePreference } from '../../../ui/theme'
import { THEME_CATALOG, type Theme } from '../../../ui/themes/catalog'
import type { MinuteFormat } from '../../../domain/trip/minute-format'
import { MonitorIcon, MoonIcon, SunIcon } from '../../../ui/icons'
import { SegmentedControl } from '../../../ui/segmented-control'
import { Select } from '../../../ui/select'

interface AppearanceSectionProps {
  readonly preference: ThemePreference
  readonly onChange: (preference: ThemePreference) => void
  readonly minuteFormat: MinuteFormat
  readonly onMinuteFormatChange: (format: MinuteFormat) => void
}

const BASE_THEME_LEADING: Partial<Record<Theme, ReactNode>> = {
  light: <SunIcon size={16} />,
  dark: <MoonIcon size={16} />,
}

const THEME_OPTIONS = [
  { value: 'system', label: 'System', leading: <MonitorIcon size={16} /> },
  ...THEME_CATALOG.map(({ id, label }) => ({
    value: id,
    label,
    leading: BASE_THEME_LEADING[id] ?? <span className="settings-theme-swatch" data-theme-choice={id} />,
  })),
]

const MINUTE_FORMAT_CHOICES = [
  { value: 'm', label: '12m', accessibleLabel: '12 minutes shown as 12m' },
  { value: 'prime', label: '12′', accessibleLabel: '12 minutes shown as 12′' },
  { value: 'min', label: '12 min', accessibleLabel: '12 minutes shown as 12 min' },
] as const

const MINUTE_FORMAT_OPTIONS = MINUTE_FORMAT_CHOICES.map(({ value, label, accessibleLabel }) => ({
  value,
  label: (
    <>
      <span className="settings-minute-format-preview" aria-hidden="true">{label}</span>
      <span className="visually-hidden">{accessibleLabel}</span>
    </>
  ),
}))

export function AppearanceSection({
  preference,
  onChange,
  minuteFormat,
  onMinuteFormatChange,
}: AppearanceSectionProps) {
  function handleThemeChange(value: string) {
    if (value === 'system' || THEME_CATALOG.some(({ id }) => id === value)) {
      onChange(value as ThemePreference)
    }
  }

  function handleMinuteFormatChange(value: string) {
    if (MINUTE_FORMAT_CHOICES.some((choice) => choice.value === value)) {
      onMinuteFormatChange(value as MinuteFormat)
    }
  }

  return (
    <div className="settings-appearance-card">
      <div className="settings-choice-group">
        <Select
          label="Theme"
          value={preference}
          options={THEME_OPTIONS}
          onChange={handleThemeChange}
          size="lg"
          checkPosition="end"
          className="settings-theme-select"
        />
      </div>
      <div className="settings-choice-group">
        <div className="settings-choice-heading" id="settings-minute-format-heading">
          Minute format
        </div>
        <SegmentedControl
          className="settings-choice-options"
          label="Minute format"
          options={MINUTE_FORMAT_OPTIONS}
          value={minuteFormat}
          onValueChange={handleMinuteFormatChange}
        />
      </div>
    </div>
  )
}
