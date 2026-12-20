import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Field } from '@base-ui/react/field'
import { NumberField } from '@base-ui/react/number-field'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { IconButton } from '../../../../ui/button'
import { AlertCircleIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from '../../../../ui/icons'
import { FLOOR_UNSET, OTHER_FLOOR } from './draft'

const DEFAULT_FLOORS = [-1, 0, 1, 2, 3, 4, 5] as const

interface FloorOption {
  readonly value: string
  readonly label: string
}

function floorLabel(floor: number): string {
  if (floor === 0) return 'G'
  return floor < 0 ? `B${Math.abs(floor)}` : String(floor)
}

export function FloorPicker({
  floor,
  otherFloor,
  observedFloors,
  error,
  onFloorChange,
  onOtherFloorChange,
}: {
  readonly floor: string
  readonly otherFloor: string
  readonly observedFloors: readonly number[] | undefined
  readonly error: string | undefined
  readonly onFloorChange: (value: string) => void
  readonly onOtherFloorChange: (value: string) => void
}) {
  const [scrollState, setScrollState] = useState({ canScrollLeft: false, canScrollRight: false })
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const otherFloorInputRef = useRef<HTMLInputElement>(null)
  const floorOptions = useMemo(() => {
    const floors = observedFloors?.length ? observedFloors : DEFAULT_FLOORS
    return floors.map((value) => ({ value: String(value), label: floorLabel(value) }))
  }, [observedFloors])
  const choices = useMemo<readonly FloorOption[]>(() => [
    { value: FLOOR_UNSET, label: 'Not set' },
    ...floorOptions,
    { value: OTHER_FLOOR, label: 'Other…' },
  ], [floorOptions])
  const selectedValue = floor === ''
    ? FLOOR_UNSET
    : floor === OTHER_FLOOR || !floorOptions.some(({ value }) => value === floor)
      ? OTHER_FLOOR
      : floor
  const displayedOtherFloor = floor === OTHER_FLOOR
    ? otherFloor
    : selectedValue === OTHER_FLOOR
      ? floor
      : otherFloor

  const updateScrollState = useCallback((element: HTMLElement): void => {
    const maxScrollLeft = Math.max(0, element.scrollWidth - element.clientWidth)
    const nextState = {
      canScrollLeft: element.scrollLeft > 4,
      canScrollRight: element.scrollLeft < maxScrollLeft - 4,
    }
    setScrollState((current) => (
      current.canScrollLeft === nextState.canScrollLeft && current.canScrollRight === nextState.canScrollRight
        ? current
        : nextState
    ))
  }, [])

  useLayoutEffect(() => {
    const selectedRadio = scrollAreaRef.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
    const selectedChoice = selectedRadio?.closest<HTMLElement>('.community-waypoint-floor-option')
    selectedChoice?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [selectedValue])

  useLayoutEffect(() => {
    const scrollArea = scrollAreaRef.current
    if (!scrollArea) return

    const update = (): void => updateScrollState(scrollArea)
    update()
    if (typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(update)
    observer.observe(scrollArea)
    if (scrollArea.firstElementChild) observer.observe(scrollArea.firstElementChild)
    return () => observer.disconnect()
  }, [choices, updateScrollState])

  const scroll = (direction: -1 | 1): void => {
    const scrollArea = scrollAreaRef.current
    if (!scrollArea) return
    const distance = Math.max(120, scrollArea.clientWidth * 0.75)
    scrollArea.scrollBy({ left: direction * distance, behavior: 'smooth' })
  }

  const otherFloorValue = displayedOtherFloor.trim() === '' || !Number.isFinite(Number(displayedOtherFloor))
    ? null
    : Number(displayedOtherFloor)

  return (
    <div id="community-submission-floor" className="community-waypoint-field community-waypoint-field--floor">
      <span className="community-waypoint-field-label" id="community-submission-floor-label">Floor (optional)</span>
      <div
        className="route-chip-scroller community-waypoint-floor-scroller"
        data-can-scroll-left={scrollState.canScrollLeft ? 'true' : undefined}
        data-can-scroll-right={scrollState.canScrollRight ? 'true' : undefined}
      >
        <div
          ref={scrollAreaRef}
          className="route-chip-list community-waypoint-floor-scroll"
          onScroll={(event) => updateScrollState(event.currentTarget)}
        >
          <RadioGroup
            aria-label="Floor (optional)"
            name="floor"
            className="community-waypoint-floor-options"
            value={selectedValue}
            onValueChange={(value) => onFloorChange(value === FLOOR_UNSET ? '' : value)}
            aria-describedby={error ? 'community-submission-floor-error' : undefined}
          >
            {choices.map(({ value, label }) => (
              <label
                key={value}
                className="route-chip community-waypoint-floor-option"
                data-floor-unset={value === FLOOR_UNSET ? 'true' : undefined}
              >
                <Radio.Root
                  value={value}
                  className="community-waypoint-floor-radio"
                />
                <span className="community-waypoint-floor-option-label">{label}</span>
              </label>
            ))}
          </RadioGroup>
        </div>
        {scrollState.canScrollLeft && <IconButton
          className="route-scroll-arrow route-scroll-arrow-left"
          label="Scroll floor options left"
          icon={<ChevronLeftIcon />}
          onClick={() => scroll(-1)}
        />}
        {scrollState.canScrollRight && <IconButton
          className="route-scroll-arrow route-scroll-arrow-right"
          label="Scroll floor options right"
          icon={<ChevronRightIcon />}
          onClick={() => scroll(1)}
        />}
      </div>
      {selectedValue === OTHER_FLOOR && <Field.Root
        className="community-waypoint-floor-other-panel"
        invalid={Boolean(error)}
      >
        <Field.Label
          className="community-waypoint-floor-other-label"
          htmlFor="community-submission-other-floor"
        >
          Other floor number
        </Field.Label>
        <div className="community-waypoint-floor-other-input-group">
          <NumberField.Root
            id="community-submission-other-floor"
            name="otherFloor"
            className="community-waypoint-floor-other-field"
            value={otherFloorValue}
            step={1}
            onValueChange={(value) => onOtherFloorChange(value === null ? '' : String(value))}
          >
            <NumberField.Input
              ref={otherFloorInputRef}
              className="community-waypoint-floor-other-input"
              placeholder="e.g. -3"
              inputMode="numeric"
              aria-describedby={error ? 'community-submission-floor-error' : undefined}
            />
          </NumberField.Root>
          {displayedOtherFloor && <IconButton
            variant="plain"
            className="community-waypoint-floor-other-clear"
            label="Clear other floor number"
            icon={<CloseIcon />}
            onClick={() => {
              onOtherFloorChange('')
              otherFloorInputRef.current?.focus()
            }}
          />}
        </div>
      </Field.Root>}
      {error && <p id="community-submission-floor-error" className="community-waypoint-field-error">
        <AlertCircleIcon className="community-waypoint-field-error-icon" size={14} />
        <span>{error}</span>
      </p>}
    </div>
  )
}