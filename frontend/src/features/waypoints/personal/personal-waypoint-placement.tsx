import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Field } from '@base-ui/react/field'
import { Input } from '@base-ui/react/input'
import { parseCoordinateInput } from '../../../domain/waypoints/parse-coordinate-input'
import type { WaypointCoordinate } from '@nusgo/shared/waypoints/waypoint'
import { Button, IconButton } from '../../../ui/button'
import { CheckIcon, CloseIcon, CompassIcon, LocateIcon, MapPinIcon, PencilIcon } from '../../../ui/icons'
import { getIsMobileViewport } from '../../../ui/mobile/mobile-viewport'

function formatCoordinateParts(value: number, positive: string, negative: string): {
  readonly value: string
  readonly hemisphere: string
} {
  return {
    value: `${Math.abs(value).toFixed(6)}°`,
    hemisphere: value < 0 ? negative : positive,
  }
}

function formatCoordinateInput(coordinate: WaypointCoordinate): string {
  return `${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}`
}

/** Latitude and longitude use their own colours, with the hemisphere suffix so colour is never the only cue. */
function CoordinateReadout({ coordinate }: { readonly coordinate: WaypointCoordinate }) {
  const latitude = formatCoordinateParts(coordinate.latitude, 'N', 'S')
  const longitude = formatCoordinateParts(coordinate.longitude, 'E', 'W')
  return (
    <span className="personal-waypoint-selected-location-coordinate" aria-live="polite">
      <span className="personal-waypoint-coordinate-value personal-waypoint-coordinate-value--latitude">{latitude.value}</span>
      <span className="personal-waypoint-coordinate-suffix"> {latitude.hemisphere}</span>
      <span className="personal-waypoint-coordinate-separator"> · </span>
      <span className="personal-waypoint-coordinate-value personal-waypoint-coordinate-value--longitude">{longitude.value}</span>
      <span className="personal-waypoint-coordinate-suffix"> {longitude.hemisphere}</span>
    </span>
  )
}

const OUTSIDE_SINGAPORE_NOTE = 'This point is outside Singapore. Check latitude comes first.'

export function PersonalWaypointPlacement({
  coordinate,
  showCurrentLocationAction,
  onUseMapCentre,
  onUseCurrentLocation,
  onApplyCoordinate,
  onContinue,
  onCancel,
}: {
  readonly coordinate: WaypointCoordinate
  readonly showCurrentLocationAction?: boolean
  readonly onUseMapCentre?: () => void
  readonly onUseCurrentLocation?: () => void
  /** Called with a coordinate the person typed or pasted; it has passed validation. */
  readonly onApplyCoordinate: (coordinate: WaypointCoordinate) => void
  readonly onContinue: () => void
  readonly onCancel: () => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const returnFocusToEdit = useRef(false)
  const [editing, setEditing] = useState(false)
  // The input follows the pin until the person types, so a pin drag never leaves stale text to apply.
  const [typed, setTyped] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  // Remember which point the warning belongs to, so moving the pin elsewhere clears it.
  const [warnedFor, setWarnedFor] = useState<string | null>(null)
  const currentText = formatCoordinateInput(coordinate)
  const inputValue = typed ?? currentText
  const visibleWarning = warning && warnedFor === currentText ? warning : ''

  useEffect(() => {
    headingRef.current?.focus()
  }, [])
  useEffect(() => {
    if (editing) {
      if (!getIsMobileViewport()) {
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    } else if (returnFocusToEdit.current) {
      returnFocusToEdit.current = false
      editButtonRef.current?.focus()
    }
  }, [editing])

  const openEdit = (): void => {
    setTyped(null)
    setError(null)
    setEditing(true)
  }
  const closeEdit = (): void => {
    returnFocusToEdit.current = true
    setTyped(null)
    setError(null)
    setEditing(false)
  }
  /** Applies the typed text when it is valid; otherwise shows why and keeps the edit open. */
  const applyTyped = (): boolean => {
    const result = parseCoordinateInput(inputValue)
    if (!result.ok) {
      setError(result.message)
      if (!getIsMobileViewport()) inputRef.current?.focus()
      return false
    }
    onApplyCoordinate(result.coordinate)
    setWarning(result.outsideSingapore ? OUTSIDE_SINGAPORE_NOTE : null)
    setWarnedFor(formatCoordinateInput(result.coordinate))
    closeEdit()
    return true
  }
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    applyTyped()
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== 'Escape') return
    // Keep Escape from also closing the surrounding sheet or menu.
    event.preventDefault()
    event.stopPropagation()
    closeEdit()
  }
  const done = (): void => {
    if (editing && typed !== null && !applyTyped()) return
    onContinue()
  }

  return <section className="personal-waypoint-placement" aria-label="Adjust waypoint location">
    <header className="personal-waypoint-placement-header">
      <span className="personal-waypoint-placement-heading">
        <span className="personal-waypoint-placement-heading-icon" aria-hidden="true"><MapPinIcon size={18} /></span>
        <h2 ref={headingRef} tabIndex={-1}>Adjust location</h2>
      </span>
      <span className="personal-waypoint-placement-header-actions">
        <IconButton
          label="Cancel"
          title="Cancel"
          icon={<CloseIcon />}
          variant="quiet"
          onClick={onCancel}
        />
        <IconButton
          label="Done adjusting location"
          title="Done adjusting location"
          icon={<CheckIcon />}
          variant="primary"
          onClick={done}
        />
      </span>
    </header>
    <div className="personal-waypoint-location-group">
      <div className="personal-waypoint-selected-location" data-editing={editing || undefined}>
        <span className="personal-waypoint-selected-location-icon" aria-hidden="true"><MapPinIcon size={17} /></span>
        <div className="personal-waypoint-selected-location-copy">
          {editing
            ? <form className="personal-waypoint-coordinate-entry" data-owns-escape="true" onSubmit={submit} noValidate>
              <Field.Root className="personal-waypoint-coordinate-field" name="coordinate" invalid={Boolean(error)}>
                <Field.Label
                  className="visually-hidden"
                  htmlFor="personal-waypoint-coordinate-input"
                >
                  Selected location
                </Field.Label>
                <Input
                  ref={inputRef}
                  id="personal-waypoint-coordinate-input"
                  type="text"
                  inputMode="decimal"
                  name="coordinate"
                  value={inputValue}
                  placeholder="1.2966, 103.7764"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  enterKeyHint="done"
                  aria-description="Latitude, then longitude, in decimal degrees"
                  aria-invalid={Boolean(error) || undefined}
                  aria-describedby={error ? 'personal-waypoint-coordinate-error' : undefined}
                  onChange={(event) => { setTyped(event.target.value); setError(null) }}
                  onKeyDown={handleKeyDown}
                />
              </Field.Root>
            </form>
            : <CoordinateReadout coordinate={coordinate} />}
        </div>
        <IconButton
          ref={editButtonRef}
          label={editing ? 'Close coordinate entry' : 'Edit coordinates'}
          title={editing ? 'Close coordinate entry' : 'Edit coordinates'}
          icon={editing ? <CloseIcon /> : <PencilIcon />}
          variant="ghost"
          onClick={editing ? closeEdit : openEdit}
        />
      </div>
      {error && <p id="personal-waypoint-coordinate-error" className="personal-waypoint-error" role="alert">{error}</p>}
      <p className="personal-waypoint-coordinate-note" role="status">{visibleWarning}</p>
      <div className="personal-waypoint-placement-location-actions">
        <Button
          className="personal-waypoint-source-action"
          label="Use map centre"
          icon={<CompassIcon />}
          title={onUseMapCentre ? 'Use map centre' : 'Map is moving'}
          disabled={!onUseMapCentre}
          ariaDisabled={!onUseMapCentre || undefined}
          onClick={() => onUseMapCentre?.()}
        />
        {showCurrentLocationAction && <Button
          className="personal-waypoint-source-action"
          label="Use current location"
          icon={<LocateIcon />}
          title={onUseCurrentLocation ? 'Use current location' : 'Current location is unavailable'}
          disabled={!onUseCurrentLocation}
          ariaDisabled={!onUseCurrentLocation || undefined}
          ariaDescribedBy={!onUseCurrentLocation ? 'personal-waypoint-current-location-unavailable' : undefined}
          onClick={() => onUseCurrentLocation?.()}
        />}
      </div>
      <span id="personal-waypoint-current-location-unavailable" className="visually-hidden">
        {!onUseCurrentLocation ? 'Current location is unavailable' : ''}
      </span>
    </div>
  </section>
}
