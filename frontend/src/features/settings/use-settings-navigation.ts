import { useCallback, useState } from 'react'
import type { SettingsSectionId } from './settings-section'

/** Settings section navigation state lives with the Settings feature. */
export function useSettingsNavigation() {
  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(null)

  const resetActiveSection = useCallback(() => setActiveSection(null), [])

  return { activeSection, setActiveSection, resetActiveSection }
}
