import { useLayoutEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Collapsible } from '@base-ui/react/collapsible'
import { Field } from '@base-ui/react/field'
import { Input } from '@base-ui/react/input'
import { NumberField } from '@base-ui/react/number-field'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import {
  COMMUNITY_WAYPOINT_CATEGORIES,
  COMMUNITY_WAYPOINT_PRINTING_SERVICES,
  COMMUNITY_WAYPOINT_SUBMISSION_TEXT_LIMIT,
  COMMUNITY_WAYPOINT_TEXT_LIMITS,
  COMMUNITY_WAYPOINT_VENDING_ITEMS,
  COMMUNITY_WAYPOINT_VENDING_PREP_OPTIONS,
  type CommunityWaypoint,
  type CommunityWaypointPrintingService,
  type CommunityWaypointVendingItem,
  type CommunityWaypointVendingPrep,
} from '@nusgo/shared'
import type { WaypointCoordinate } from '@nusgo/shared/waypoints/waypoint'
import type { BuildingIndex } from '../../../../domain/venue/building-index'
import { describeBuildingEntry, searchBuildings } from '../../../../domain/venue/building-index'
import { Button, IconButton } from '../../../../ui/button'
import {
  AlertCircleIcon,
  BuildingIcon,
  CloseIcon,
  LocateIcon,
  SearchIcon,
  type IconProps,
} from '../../../../ui/icons'
import { CommunityWaypointCategoryIcon } from '../community-waypoint-category-icon'
import { COMMUNITY_WAYPOINT_PRINTING_SERVICE_ICONS } from '../community-waypoint-printing-service-icons'
import { COMMUNITY_WAYPOINT_VENDING_ITEM_ICONS } from '../community-waypoint-vending-item-icons'
import { COMMUNITY_WAYPOINT_VENDING_PREP_ICONS } from '../community-waypoint-vending-prep-icons'
import { OTHER_FLOOR, type SubmissionDraft, type SubmissionErrors } from './draft'
import { FloorPicker } from './floor-picker'

type SubmissionFieldValue = SubmissionDraft[keyof SubmissionDraft]

/* '' is unanswered; 'unsure' is a deliberate "I don't know" answer. Both become null in the
   submission, but the form must not make an unanswered question look answered. */
type AvailabilityAnswer = SubmissionDraft['colour']

const AVAILABILITY_ANSWERS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unsure', label: 'Not sure' },
] as const satisfies readonly { readonly value: AvailabilityAnswer; readonly label: string }[]

// HTML maxLength counts UTF-16 code units; allow one trimmed character at each edge.
const MAX_SUBMISSION_TEXT_CODE_UNITS = (COMMUNITY_WAYPOINT_SUBMISSION_TEXT_LIMIT + 1) * 2
const MAX_BUILDING_TEXT_CODE_UNITS = (COMMUNITY_WAYPOINT_TEXT_LIMITS.building + 1) * 2

function coordinateValue(value: number, positiveDirection: string, negativeDirection: string): string {
  return `${Math.abs(value).toFixed(6)}° ${value < 0 ? negativeDirection : positiveDirection}`
}

function categoryError(error: string | undefined) {
  if (!error) return null
  return (
    <p id="community-submission-category-error" className="community-waypoint-field-error">
      <AlertCircleIcon className="community-waypoint-field-error-icon" size={14} />
      <span>{error}</span>
    </p>
  )
}

function CategoryField({
  draft,
  errors,
  isCorrection,
  onFieldChange,
}: {
  readonly draft: SubmissionDraft
  readonly errors: SubmissionErrors
  readonly isCorrection: boolean
  readonly onFieldChange: (field: keyof SubmissionDraft, value: string) => void
}) {
  if (isCorrection) {
    return (
      <div className="community-waypoint-category-field">
        <RadioGroup
          aria-label="Category"
          name="category"
          className="community-waypoint-category-options community-waypoint-category-options--correction"
          value={draft.category}
          onValueChange={(value) => onFieldChange('category', value)}
          aria-describedby={errors.category ? 'community-submission-category-error' : undefined}
        >
          <label className="community-waypoint-category-option">
            <Radio.Root
              value=""
              className="community-waypoint-category-radio"
            />
            <span className="community-waypoint-category-option-label">No change proposed</span>
          </label>
          {COMMUNITY_WAYPOINT_CATEGORIES.map(({ value, label }) => (
            <label key={value} className="community-waypoint-category-option">
              <Radio.Root
                value={value}
                className="community-waypoint-category-radio"
              />
              <CommunityWaypointCategoryIcon category={value} size={20} />
              <span className="community-waypoint-category-option-label">{label}</span>
            </label>
          ))}
        </RadioGroup>
        {categoryError(errors.category)}
      </div>
    )
  }

  return (
    <fieldset className="community-waypoint-category-picker">
      <legend>Choose a category</legend>
      <RadioGroup
        aria-label="Choose a category"
        name="category"
        className="community-waypoint-category-options"
        value={draft.category}
        onValueChange={(value) => onFieldChange('category', value)}
        aria-describedby={errors.category ? 'community-submission-category-error' : undefined}
      >
        {COMMUNITY_WAYPOINT_CATEGORIES.map(({ value, label }) => (
          <label key={value} className="community-waypoint-category-option">
            <Radio.Root
              value={value}
              className="community-waypoint-category-radio"
            />
            <CommunityWaypointCategoryIcon category={value} size={23} />
            <span className="community-waypoint-category-option-label">{label}</span>
          </label>
        ))}
      </RadioGroup>
      {categoryError(errors.category)}
    </fieldset>
  )
}

function LocationField({
  coordinate,
  locationStatus,
  locationAccuracy,
  error,
  onAdjustLocation,
}: {
  readonly coordinate: WaypointCoordinate
  readonly locationStatus: 'locating' | 'ready' | 'required'
  readonly locationAccuracy: number | null
  readonly error: string | undefined
  readonly onAdjustLocation: (trigger: HTMLButtonElement) => void
}) {
  return (
    <div
      className="community-waypoint-submission-coordinate"
      role="group"
      aria-labelledby="community-submission-coordinate-label"
    >
      <div className="community-waypoint-submission-coordinate-heading">
        <strong id="community-submission-coordinate-label">Location</strong>
        {locationStatus === 'ready' && locationAccuracy !== null && Number.isFinite(locationAccuracy) && (
          <span className="community-waypoint-location-status">Using current location</span>
        )}
      </div>
      <div className="community-waypoint-submission-coordinate-content">
        {locationStatus === 'ready' ? (
          <dl className="community-waypoint-submission-coordinate-values">
            <div>
              <dt>Latitude</dt>
              <dd>{coordinateValue(coordinate.latitude, 'N', 'S')}</dd>
            </div>
            <div>
              <dt>Longitude</dt>
              <dd>{coordinateValue(coordinate.longitude, 'E', 'W')}</dd>
            </div>
          </dl>
        ) : (
          <p className="community-waypoint-location-message">
            {locationStatus === 'locating'
              ? 'Getting your current location…'
              : 'Could not get your location. Set the waypoint location on the map before sending.'}
          </p>
        )}
        <Button
          className="community-waypoint-adjust-location-action"
          label="Adjust on map"
          icon={<LocateIcon size={15} />}
          onClick={(event) => onAdjustLocation(event.currentTarget)}
          ariaDescribedBy={error ? 'community-submission-coordinate-error' : undefined}
        />
      </div>
      {error && <p id="community-submission-coordinate-error" className="community-waypoint-field-error">
        <AlertCircleIcon className="community-waypoint-field-error-icon" size={14} />
        <span>{error}</span>
      </p>}
    </div>
  )
}

function BuildingField({
  buildingIndex,
  value,
  error,
  onChange,
}: {
  readonly buildingIndex: BuildingIndex | null
  readonly value: string
  readonly error: string | undefined
  readonly onChange: (value: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 256 })
  const inputRef = useRef<HTMLInputElement>(null)
  const results = useMemo(
    () => buildingIndex && value.trim() ? searchBuildings(buildingIndex, value) : [],
    [buildingIndex, value],
  )
  const resultId = (index: number): string => `community-submission-building-result-${index}`
  useLayoutEffect(() => {
    if (!isOpen) return
    const updatePosition = (): void => {
      const input = inputRef.current
      if (!input) return
      const anchor = input.closest<HTMLElement>('.community-waypoint-building-input-group') ?? input
      const rect = anchor.getBoundingClientRect()
      const viewport = window.visualViewport
      const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight
      setPopupPosition({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(80, Math.min(256, visibleBottom - rect.bottom - 12)),
      })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    window.visualViewport?.addEventListener('resize', updatePosition)
    window.visualViewport?.addEventListener('scroll', updatePosition)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      window.visualViewport?.removeEventListener('resize', updatePosition)
      window.visualViewport?.removeEventListener('scroll', updatePosition)
    }
  }, [isOpen])
  const choose = (entry: NonNullable<typeof results>[number]): void => {
    onChange(entry.name)
    setIsOpen(false)
    setActiveIndex(-1)
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((current) => (current + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((current) => current <= 0 ? results.length - 1 : current - 1)
    } else if (event.key === 'Enter' && isOpen && activeIndex >= 0 && results[activeIndex]) {
      event.preventDefault()
      choose(results[activeIndex])
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      event.stopPropagation()
      setIsOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <Field.Root
      className="community-waypoint-field community-waypoint-field--search"
      name="building"
      invalid={Boolean(error)}
    >
      <Field.Label
        className="community-waypoint-field-label"
        htmlFor="community-submission-building"
      >
        Building or landmark
      </Field.Label>
      <div className="community-waypoint-building-combobox">
        <div className="community-waypoint-building-input-group">
          <SearchIcon className="community-waypoint-building-input-icon" />
          <Input
            ref={inputRef}
            id="community-submission-building"
            name="building"
            type="text"
            className="community-waypoint-building-input"
            value={value}
            placeholder="Search buildings or landmarks"
            autoComplete="off"
            inputMode="search"
            enterKeyHint="search"
            autoCorrect="off"
            spellCheck={false}
            maxLength={MAX_BUILDING_TEXT_CODE_UNITS}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls="community-submission-building-listbox"
            aria-activedescendant={isOpen && activeIndex >= 0 ? resultId(activeIndex) : undefined}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? 'community-submission-building-error' : undefined}
            onFocus={() => setIsOpen(true)}
            onBlur={() => { setIsOpen(false); setActiveIndex(-1) }}
            onChange={(event) => { onChange(event.target.value); setIsOpen(true); setActiveIndex(-1) }}
            onKeyDown={handleKeyDown}
          />
          {value && (
            <IconButton
              variant="plain"
              className="community-waypoint-building-clear"
              label="Clear Building or landmark"
              icon={<CloseIcon />}
              onClick={() => {
                onChange('')
                setIsOpen(true)
                setActiveIndex(-1)
                inputRef.current?.focus()
              }}
            />
          )}
        </div>
        {isOpen && createPortal(<div
          id="community-submission-building-listbox"
          className="community-waypoint-building-popup"
          role="listbox"
          aria-label="Building suggestions"
          style={popupPosition}
        >
          {results.length > 0 ? results.map((entry, index) => {
            const secondary = describeBuildingEntry(entry)
            return <div
              key={entry.id}
              id={resultId(index)}
              className="community-waypoint-building-item"
              role="option"
              aria-selected={activeIndex === index}
              data-highlighted={activeIndex === index ? 'true' : undefined}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(entry)}
            >
              <BuildingIcon className="community-waypoint-building-item-icon" />
              <span className="community-waypoint-building-item-label">
                <strong>{entry.name}</strong>
                {secondary && <span>{secondary}</span>}
              </span>
            </div>
          }) : <div className="community-waypoint-building-empty">
            {value.trim()
              ? 'No matching buildings. You can keep your text.'
              : 'Search for a building or landmark.'}
          </div>}
        </div>, document.body)}
      </div>
      {error && <Field.Error
        id="community-submission-building-error"
        className="community-waypoint-field-error"
        match={Boolean(error)}
      >
        <AlertCircleIcon className="community-waypoint-field-error-icon" size={14} />
        <span>{error}</span>
      </Field.Error>}
    </Field.Root>
  )
}

function TextField({
  id,
  name,
  label,
  value,
  error,
  required = false,
  maxLength,
  onChange,
}: {
  readonly id: string
  readonly name: 'explanation' | 'requestedChange'
  readonly label: string
  readonly value: string
  readonly error: string | undefined
  readonly required?: boolean
  readonly maxLength: number
  readonly onChange: (value: string) => void
}) {
  const errorId = `${id}-error`
  return (
    <Field.Root
      className="community-waypoint-field community-waypoint-field--multiline"
      name={name}
      invalid={Boolean(error)}
    >
      <Field.Label className="community-waypoint-field-label" htmlFor={id}>{label}</Field.Label>
      <Field.Control
        id={id}
        className="community-waypoint-field-control community-waypoint-field-control--multiline"
        placeholder=" "
        value={value}
        required={required}
        maxLength={maxLength}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        render={<textarea name={name} rows={2} />}
      />
      {error && <Field.Error
        id={errorId}
        className="community-waypoint-field-error"
        match={Boolean(error)}
      >
        <AlertCircleIcon className="community-waypoint-field-error-icon" size={14} />
        <span>{error}</span>
      </Field.Error>}
    </Field.Root>
  )
}

function PillChoices<T extends string>({
  legend,
  options,
  icons,
  selected,
  onToggle,
}: {
  readonly legend: string
  readonly options: readonly { readonly value: T; readonly label: string }[]
  readonly icons?: Readonly<Record<string, ComponentType<IconProps> | undefined>>
  readonly selected: readonly T[]
  readonly onToggle: (value: T) => void
}) {
  return (
    <fieldset className="community-waypoint-details-group">
      <legend className="community-waypoint-details-legend">{legend}</legend>
      <div className="community-waypoint-details-chips">
        {options.map(({ value, label }) => {
          const Icon = icons?.[value]
          return (
            <Button
              key={value}
              label={label}
              className="community-waypoint-choice"
              variant="ghost"
              icon={Icon ? <Icon size={15} /> : undefined}
              pressed={selected.includes(value)}
              onClick={() => onToggle(value)}
            />
          )
        })}
      </div>
    </fieldset>
  )
}

function toggleValue<T>(values: readonly T[], value: T): readonly T[] {
  return values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value]
}

function PriceInput({
  id,
  name,
  label,
  value,
  error,
  onChange,
}: {
  readonly id: string
  readonly name: 'grayscalePricePerPage' | 'colourPricePerPage'
  readonly label: string
  readonly value: string
  readonly error: string | undefined
  readonly onChange: (value: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const trimmedValue = value.trim()
  const parsedValue = trimmedValue === '' ? null : Number(trimmedValue)
  const numberValue = parsedValue !== null && Number.isFinite(parsedValue) ? parsedValue : null
  const errorId = `${id}-error`

  return (
    <Field.Root className="community-waypoint-details-price-field" invalid={Boolean(error)}>
      <Field.Label className="community-waypoint-details-price-label" htmlFor={id}>{label}</Field.Label>
      <div className="community-waypoint-details-price-input-group">
        <span className="community-waypoint-details-currency" aria-hidden="true">S$</span>
        <NumberField.Root
          id={id}
          name={name}
          className="community-waypoint-details-number-field"
          value={numberValue}
          min={0}
          step={0.01}
          onValueChange={(nextValue) => onChange(nextValue === null ? '' : String(nextValue))}
        >
          <NumberField.Input
            ref={inputRef}
            className="community-waypoint-details-input"
            aria-label={`${label} price per page in Singapore dollars`}
            aria-describedby={error ? errorId : undefined}
            placeholder=" "
          />
        </NumberField.Root>
        {value && <IconButton
          variant="plain"
          className="community-waypoint-details-clear"
          label={`Clear ${label} price`}
          icon={<CloseIcon />}
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
        />}
      </div>
      {error && <Field.Error
        id={errorId}
        className="community-waypoint-field-error"
        match={Boolean(error)}
      >
        <AlertCircleIcon className="community-waypoint-field-error-icon" size={14} />
        <span>{error}</span>
      </Field.Error>}
    </Field.Root>
  )
}

function CategoryDetailsFields({
  category,
  draft,
  errors,
  onFieldChange,
}: {
  readonly category: 'printing' | 'vending_machine' | 'toilet'
  readonly draft: SubmissionDraft
  readonly errors: SubmissionErrors
  readonly onFieldChange: (field: keyof SubmissionDraft, value: SubmissionFieldValue) => void
}) {
  if (category === 'printing') {
    return (
      <div className="community-waypoint-submission-details community-waypoint-submission-details--printing">
        <PillChoices<CommunityWaypointPrintingService>
          legend="Services"
          options={COMMUNITY_WAYPOINT_PRINTING_SERVICES}
          icons={COMMUNITY_WAYPOINT_PRINTING_SERVICE_ICONS}
          selected={draft.services}

          onToggle={(value) => onFieldChange('services', toggleValue(draft.services, value))}
        />
        <PillChoices<AvailabilityAnswer>
          legend="Colour printing"
          options={AVAILABILITY_ANSWERS}
          /* Nothing is pressed until the user answers. 'unsure' is a real answer, so it
             presses; only the untouched state leaves the group blank. */
          selected={draft.colour === '' ? [] : [draft.colour]}
          onToggle={(value) => {
            /* The answer is recorded as given. Both '' and 'unsure' reach the server as
               null, but the form must not claim an answer the user never chose, nor lose
               the one they did. An explicit option is required here because a chosen radio
               cannot be deselected with the keyboard, and pressing a pill again to clear is
               a gesture nothing on screen advertises. */
            onFieldChange('colour', value)
            if (value !== 'yes') onFieldChange('colourPricePerPage', '')
          }}
        />
        <fieldset className="community-waypoint-details-group">
          <legend className="community-waypoint-details-legend">Price per page</legend>
          {draft.colour !== 'yes' && <p className="community-waypoint-details-price-hint">
            Select Yes above to add a colour price.
          </p>}
          <div className={draft.colour === 'yes'
            ? 'community-waypoint-details-price-fields'
            : 'community-waypoint-details-price-fields community-waypoint-details-price-fields--single'}>
            <PriceInput
              id="community-submission-grayscale-price"
              name="grayscalePricePerPage"
              label="Black and white"
              value={draft.grayscalePricePerPage}
              error={errors.grayscalePricePerPage}
              onChange={(value) => onFieldChange('grayscalePricePerPage', value)}
            />
            {/* Mounted only when colour printing exists: a disabled field would repeat the
                word "Colour" a third time and give no reason for being unusable. */}
            {draft.colour === 'yes' && <PriceInput
              id="community-submission-colour-price"
              name="colourPricePerPage"
              label="Colour"
              value={draft.colourPricePerPage}
              error={errors.colourPricePerPage}
              onChange={(value) => onFieldChange('colourPricePerPage', value)}
            />}
          </div>
        </fieldset>
      </div>
    )
  }

  if (category === 'toilet') {
    return (
      <div className="community-waypoint-submission-details community-waypoint-submission-details--toilet">
        <PillChoices<AvailabilityAnswer>
          legend="Bidet available"
          options={AVAILABILITY_ANSWERS}
          selected={draft.bidet === '' ? [] : [draft.bidet]}
          onToggle={(value) => onFieldChange('bidet', value)}
        />
      </div>
    )
  }

  return (
    <div className="community-waypoint-submission-details community-waypoint-submission-details--vending">
      <PillChoices<CommunityWaypointVendingItem>
        legend="Items"
        options={COMMUNITY_WAYPOINT_VENDING_ITEMS}
        icons={COMMUNITY_WAYPOINT_VENDING_ITEM_ICONS}
        selected={draft.items}

        onToggle={(value) => onFieldChange('items', toggleValue(draft.items, value))}
      />
      <PillChoices<CommunityWaypointVendingPrep>
        legend="Prep"
        options={COMMUNITY_WAYPOINT_VENDING_PREP_OPTIONS}
        icons={COMMUNITY_WAYPOINT_VENDING_PREP_ICONS}
        selected={draft.prep}

        onToggle={(value) => onFieldChange('prep', toggleValue(draft.prep, value))}
      />
    </div>
  )
}

function MoreDetailsField({
  draft,
  errors,
  waypoint,
  isOpen,
  onOpenChange,
  onFieldChange,
}: {
  readonly draft: SubmissionDraft
  readonly errors: SubmissionErrors
  readonly waypoint: CommunityWaypoint | null
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  readonly onFieldChange: (field: keyof SubmissionDraft, value: SubmissionFieldValue) => void
}) {
  const category = draft.category || waypoint?.category
  if (category !== 'printing' && category !== 'vending_machine' && category !== 'toilet') return null
  /* Counts the answers currently filled in, so a collapsed section still says it holds
     something. The disclosure's open state lives in the DOM, so this is not conditional
     on it: the count is also useful while the section is open with many options.
     "Not sure" is an answer, but it carries no fact to review, so it is not counted. */
  const filledCount = category === 'printing'
    ? draft.services.length + (draft.colour === 'yes' || draft.colour === 'no' ? 1 : 0) +
      (draft.grayscalePricePerPage.trim() === '' ? 0 : 1) +
      (draft.colour === 'yes' && draft.colourPricePerPage.trim() !== '' ? 1 : 0)
    : category === 'toilet'
      ? draft.bidet === 'yes' || draft.bidet === 'no' ? 1 : 0
      : draft.items.length + draft.prep.length

  return (
    <Collapsible.Root
      className="community-waypoint-more-details"
      open={isOpen}
      onOpenChange={onOpenChange}
    >
      <Collapsible.Trigger className="community-waypoint-more-details-trigger">
        <span>More details</span>
        <span className="community-waypoint-more-details-count">
          {filledCount > 0 ? `· ${filledCount} added` : '(optional)'}
        </span>
      </Collapsible.Trigger>
      <Collapsible.Panel className="community-waypoint-more-details-panel" keepMounted>
        <CategoryDetailsFields
          category={category}
          draft={draft}
          errors={errors}
          onFieldChange={onFieldChange}
        />
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}

export function CommunityWaypointSubmissionFields({
  draft,
  errors,
  waypoint,
  coordinate,
  locationStatus,
  locationAccuracy,
  buildingIndex,
  observedFloors,
  isDetailsOpen,
  onDetailsOpenChange,
  onFieldChange,
  onAdjustLocation,
}: {
  readonly draft: SubmissionDraft
  readonly errors: SubmissionErrors
  readonly waypoint: CommunityWaypoint | null
  readonly coordinate: WaypointCoordinate
  readonly locationStatus: 'locating' | 'ready' | 'required'
  readonly locationAccuracy: number | null
  readonly buildingIndex: BuildingIndex | null
  readonly observedFloors: readonly number[] | undefined
  readonly isDetailsOpen: boolean
  readonly onDetailsOpenChange: (isOpen: boolean) => void
  readonly onFieldChange: (field: keyof SubmissionDraft, value: SubmissionFieldValue) => void
  readonly onAdjustLocation: (trigger: HTMLButtonElement) => void
}) {
  const isCorrection = waypoint !== null

  return (
    <>
      {isCorrection && <p className="community-waypoint-submission-target">
        <span>Correction for</span>
        <strong>{waypoint.displayLabel}</strong>
      </p>}

      <CategoryField draft={draft} errors={errors} isCorrection={isCorrection} onFieldChange={onFieldChange} />
      <LocationField
        coordinate={coordinate}
        locationStatus={locationStatus}
        locationAccuracy={locationAccuracy}
        error={errors.coordinate}
        onAdjustLocation={onAdjustLocation}
      />

      {isCorrection && <TextField
        id="community-submission-correction"
        name="requestedChange"
        label="What needs correcting?"
        value={draft.requestedChange}
        error={errors.requestedChange}
        required
        maxLength={MAX_SUBMISSION_TEXT_CODE_UNITS}
        onChange={(value) => onFieldChange('requestedChange', value)}
      />}

      <section className="community-waypoint-extra-fields" aria-labelledby="community-submission-building-floor-heading">
        <h3 id="community-submission-building-floor-heading" className="community-waypoint-extra-fields-title">
          Building and floor <span>(optional)</span>
        </h3>
        <div className="community-waypoint-extra-fields-content">
          <BuildingField
            buildingIndex={buildingIndex}
            value={draft.building}
            error={errors.building}
            onChange={(value) => onFieldChange('building', value)}
          />
          <FloorPicker
            floor={draft.floor}
            otherFloor={draft.otherFloor}
            observedFloors={observedFloors}
            error={errors.floor}
            onFloorChange={(value) => onFieldChange('floor', value)}
            onOtherFloorChange={(value) => {
              onFieldChange('floor', OTHER_FLOOR)
              onFieldChange('otherFloor', value)
            }}
          />
        </div>
      </section>

      <MoreDetailsField
        draft={draft}
        errors={errors}
        waypoint={waypoint}
        isOpen={isDetailsOpen}
        onOpenChange={onDetailsOpenChange}
        onFieldChange={onFieldChange}
      />

      {!isCorrection && <TextField
        id="community-submission-explanation"
        name="explanation"
        label="Note for reviewers"
        value={draft.explanation}
        error={errors.explanation}
        maxLength={MAX_SUBMISSION_TEXT_CODE_UNITS}
        onChange={(value) => onFieldChange('explanation', value)}
      />}
    </>
  )
}