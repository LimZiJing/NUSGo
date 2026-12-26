import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '../../ui/button'
import { SegmentedControl } from '../../ui/segmented-control'
import { SearchField } from '../../ui/search-field'
import type { ThemePreference } from '../../ui/theme'
import type { MinuteFormat } from '../../domain/trip/minute-format'
import {
  PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS,
  type PushReminderLeadTimeSeconds,
} from '@nusgo/shared/push/reminders'
import { AppearanceSection } from './components/appearance-section'
import { FavouritesSection, type FavoriteStopSummary } from './components/favourites-section'
import { AboutSection } from './components/about-section'
import { PushNotificationsSection } from './components/push-notifications-section'
import { WaypointsSection } from './components/waypoints-section'
import { usePushNotifications } from './use-push-notifications'
import { BellIcon, ChevronRightIcon, FavoriteIcon, InfoIcon, MapPinIcon, PaletteIcon } from '../../ui/icons'
import { SETTINGS_SECTION_TITLES, type SettingsSectionId } from './settings-section'
import type { PushNotificationService } from '../../domain/push/push-notifications'
import type { BuildingCatalogueSource } from '@nusgo/shared/venue/buildings'
import type { TransitNetworkMetadata } from '@nusgo/shared/transit/types'
import './styles/settings-content.css'

interface SettingsContentProps {
  readonly themePreference: ThemePreference
  readonly onThemePreferenceChange: (preference: ThemePreference) => void
  readonly minuteFormat: MinuteFormat
  readonly onMinuteFormatChange: (format: MinuteFormat) => void
  readonly reminderLeadTime: PushReminderLeadTimeSeconds
  readonly onReminderLeadTimeChange: (seconds: PushReminderLeadTimeSeconds) => void
  readonly favoriteStops: readonly FavoriteStopSummary[]
  readonly onReorderFavorite: (stopId: string, targetIndex: number) => boolean
  readonly onRemoveFavorite: (stopId: string) => void
  readonly onClearFavorites: () => void
  readonly transitMetadata: TransitNetworkMetadata | null
  readonly buildingSource: BuildingCatalogueSource | null
  readonly communityWaypointDownloadUrl: string
  readonly dataVersion: string
  /** Supplied by app composition so this feature never imports an infrastructure adapter. */
  readonly pushNotifications: PushNotificationService
  readonly activeSection: SettingsSectionId | null
  readonly onActiveSectionChange: (section: SettingsSectionId | null) => void
}

interface SettingsSectionConfig {
  readonly id: SettingsSectionId
  readonly label: string
  readonly searchTerms: string
  readonly icon: ReactNode
}

const SETTINGS_SECTIONS: readonly SettingsSectionConfig[] = [
  {
    id: 'appearance',
    label: SETTINGS_SECTION_TITLES.appearance,
    searchTerms: 'theme themes palette palettes system light dark nus matcha sakura minute minutes format',
    icon: <PaletteIcon />,
  },
  {
    id: 'notifications',
    label: SETTINGS_SECTION_TITLES.notifications,
    searchTerms: 'notification notifications push alert alerts delay delays service announcement announcements bell remind reminder before lead time timing',
    icon: <BellIcon />,
  },
  {
    id: 'favourites',
    label: SETTINGS_SECTION_TITLES.favourites,
    searchTerms: 'favourite favourites favorite favorites saved bus stops reorder reordering remove clear all',
    icon: <FavoriteIcon filled />,
  },
  {
    id: 'about',
    label: SETTINGS_SECTION_TITLES.about,
    searchTerms: 'data source sources version feedback attribution credits github repo source code open source',
    icon: <InfoIcon />,
  },
  {
    id: 'waypoints',
    label: SETTINGS_SECTION_TITLES.waypoints,
    searchTerms: 'waypoint waypoints community download geojson approved',
    icon: <MapPinIcon />,
  },
]

const SEARCH_RESULTS_ID = 'settings-search-results'

const REMINDER_LEAD_TIME_OPTIONS = PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS.map((seconds) => {
  const minutes = Math.round(seconds / 60)
  return {
    value: String(seconds),
    label: (
      <>
        <span className="settings-minute-format-preview" aria-hidden="true">{minutes}m</span>
        <span className="visually-hidden">
          {minutes === 1 ? '1 minute' : `${minutes} minutes`} before arrival
        </span>
      </>
    ),
  }
})

function matchesSettingsSection(section: SettingsSectionConfig, query: string): boolean {
  const searchableText = [section.label, section.searchTerms]
    .join(' ')
    .toLocaleLowerCase()

  return query.split(/\s+/).every((term) => searchableText.includes(term))
}

function SettingsSearchResults({
  sections,
  activeIndex,
  onActiveIndexChange,
  onSelect,
}: {
  readonly sections: readonly SettingsSectionConfig[]
  readonly activeIndex: number
  readonly onActiveIndexChange: (index: number) => void
  readonly onSelect: (section: SettingsSectionId) => void
}) {
  if (sections.length === 0) {
    return <p className="settings-search-empty" role="status">No matching settings.</p>
  }

  return (
    <div className="settings-search-results" id={SEARCH_RESULTS_ID} role="listbox" aria-label="Settings section results">
      {sections.map((section, index) => (
        <Button
          className="settings-search-result"
          key={section.id}
          id={'settings-search-result-' + index}
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={index === activeIndex}
          variant="secondary"
          onMouseEnter={() => onActiveIndexChange(index)}
          onClick={() => onSelect(section.id)}
        >
          <span className="settings-search-result-row">
            <span className="settings-search-result-icon menu-icon-tile" aria-hidden="true">{section.icon}</span>
            <span className="settings-search-result-label">{section.label}</span>
            <ChevronRightIcon className="settings-search-result-chevron" size={16} aria-hidden="true" />
          </span>
        </Button>
      ))}
    </div>
  )
}
export function SettingsContent({
  themePreference,
  onThemePreferenceChange,
  minuteFormat,
  onMinuteFormatChange,
  reminderLeadTime,
  onReminderLeadTimeChange,
  favoriteStops,
  onReorderFavorite,
  onRemoveFavorite,
  onClearFavorites,
  transitMetadata,
  buildingSource,
  communityWaypointDownloadUrl,
  dataVersion,
  pushNotifications,
  activeSection,
  onActiveSectionChange,
}: SettingsContentProps) {
  const push = usePushNotifications(pushNotifications)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeResult, setActiveResult] = useState({ query: '', index: 0 })
  const sectionListRef = useRef<HTMLUListElement>(null)
  const sectionContentRef = useRef<HTMLElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const previousSectionRef = useRef(activeSection)
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase()
  const activeResultIndex = activeResult.query === normalizedQuery ? activeResult.index : 0
  const isSearching = normalizedQuery.length > 0
  const searchResults = useMemo(
    () => isSearching
      ? SETTINGS_SECTIONS.filter((section) => matchesSettingsSection(section, normalizedQuery))
      : [],
    [isSearching, normalizedQuery],
  )

  useLayoutEffect(() => {
    if (previousSectionRef.current === activeSection) return
    const focusTarget = activeSection === null ? sectionListRef.current : sectionContentRef.current
    focusTarget?.focus()
    previousSectionRef.current = activeSection
  }, [activeSection])

  const setActiveResultIndex = (index: number): void => {
    setActiveResult({ query: normalizedQuery, index })
  }

  const selectSection = (section: SettingsSectionId): void => {
    onActiveSectionChange(section)
    setSearchQuery('')
    setActiveResultIndex(0)
  }

  const handleSearchEscape = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape' && searchQuery) {
      event.preventDefault()
      event.stopPropagation()
      setSearchQuery('')
      setActiveResultIndex(0)
      return
    }
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (!isSearching || searchResults.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveResultIndex((activeResultIndex + 1) % searchResults.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveResultIndex((activeResultIndex - 1 + searchResults.length) % searchResults.length)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveResultIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveResultIndex(searchResults.length - 1)
    } else if (event.key === 'Enter') {
      const result = searchResults[activeResultIndex]
      if (!result) return
      event.preventDefault()
      selectSection(result.id)
    }
  }

  const activeResultId = isSearching && searchResults.length > 0
    ? 'settings-search-result-' + activeResultIndex
    : undefined

  const selectedSection = activeSection === null
    ? null
    : SETTINGS_SECTIONS.find(({ id }) => id === activeSection) ?? null

  const renderSectionContent = (section: SettingsSectionConfig): ReactNode => (
    <div className="settings-panel-content">
      {section.id === 'appearance' && (
        <AppearanceSection
          preference={themePreference}
          onChange={onThemePreferenceChange}
          minuteFormat={minuteFormat}
          onMinuteFormatChange={onMinuteFormatChange}
        />
      )}
      {section.id === 'notifications' && (
        <>
          <PushNotificationsSection
            availability={push.availability}
            permission={push.permission}
            enabled={push.enabled}
            busy={push.busy}
            errorMessage={push.errorMessage}
            onEnable={push.enable}
            onDisable={push.disable}
          />
          <div className="settings-appearance-card">
            <div className="settings-choice-group">
              <div className="settings-choice-heading" id="settings-reminder-lead-time-heading">
                Remind before
              </div>
              <SegmentedControl
                className="settings-choice-options"
                label="Remind before"
                options={REMINDER_LEAD_TIME_OPTIONS}
                value={String(reminderLeadTime)}
                onValueChange={(value) => {
                  const next = PUSH_REMINDER_LEAD_TIME_OPTIONS_SECONDS.find((seconds) => String(seconds) === value)
                  if (next !== undefined) onReminderLeadTimeChange(next)
                }}
              />
            </div>
          </div>
        </>
      )}
      {section.id === 'favourites' && (
        <FavouritesSection
          stops={favoriteStops}
          onReorderFavorite={onReorderFavorite}
          onRemoveFavorite={onRemoveFavorite}
          onClearFavorites={onClearFavorites}
        />
      )}
      {section.id === 'about' && (
        <AboutSection
          dataVersion={dataVersion}
          transitMetadata={transitMetadata}
          buildingSource={buildingSource}
        />
      )}
      {section.id === 'waypoints' && (
        <WaypointsSection communityWaypointDownloadUrl={communityWaypointDownloadUrl} />
      )}
    </div>
  )

  return (
    <div className={`settings-content${selectedSection ? ' settings-content--detail' : ' settings-content--home'}`}>
      {selectedSection === null ? (
        <>
          <div className="settings-navigation">
            <div
              className="settings-search-input settings-search-row"
              data-owns-escape={searchQuery ? 'true' : undefined}
              onKeyDown={handleSearchEscape}
            >
              <label className="visually-hidden" htmlFor="settings-search">Search settings</label>
              <SearchField
                id="settings-search"
                placeholder="Search settings"
                inputRef={searchInputRef}
                onClear={() => {
                  setSearchQuery('')
                  setActiveResultIndex(0)
                }}
                clearLabel="Clear Search settings"
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-controls={isSearching && searchResults.length > 0 ? SEARCH_RESULTS_ID : undefined}
                aria-expanded={isSearching && searchResults.length > 0}
                aria-activedescendant={activeResultId}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
            </div>
            {isSearching && (
              <SettingsSearchResults
                sections={searchResults}
                activeIndex={activeResultIndex}
                onActiveIndexChange={setActiveResultIndex}
                onSelect={selectSection}
              />
            )}
          </div>
          {!isSearching && (
            <ul
              className="settings-section-list"
              id="settings-section-list"
              role="list"
              aria-label="Settings categories"
              tabIndex={-1}
              ref={sectionListRef}
            >
              {SETTINGS_SECTIONS.map((section) => (
                <li className="settings-section-item" key={section.id}>
                  <Button
                    className="settings-section-button"
                    type="button"
                    variant="secondary"
                    onClick={() => selectSection(section.id)}
                  >
                    <span className="settings-section-row">
                      <span className="settings-section-icon menu-icon-tile" aria-hidden="true">{section.icon}</span>
                      <span className="settings-section-label">{section.label}</span>
                      <ChevronRightIcon className="settings-section-chevron" size={18} aria-hidden="true" />
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <section
          className="settings-panel settings-panel--detail"
          role="region"
          aria-label={selectedSection.label}
          tabIndex={-1}
          ref={sectionContentRef}
        >
          {renderSectionContent(selectedSection)}
        </section>
      )}
    </div>
  )
}
