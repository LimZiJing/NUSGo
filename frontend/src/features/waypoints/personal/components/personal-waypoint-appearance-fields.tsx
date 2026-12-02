import { useState } from 'react'
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList'
import type { IconProps } from '../../../../ui/icons'
import { Button } from '../../../../ui/button'
import type { PersonalWaypointDraft } from '../../../../domain/waypoints/personal/create-personal-waypoint'
import {
  DEFAULT_PERSONAL_WAYPOINT_MARKER_COLOR,
  DEFAULT_PERSONAL_WAYPOINT_MARKER_ICON,
  PERSONAL_WAYPOINT_MARKER_COLOR_OPTIONS,
  PERSONAL_WAYPOINT_MARKER_ICON_OPTIONS,
} from '../../../../domain/waypoints/personal/personal-waypoint'
import {
  ArmchairIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleDotIcon,
  CoffeeIcon,
  FavoriteIcon,
  TreePineIcon,
} from '../../../../ui/icons'

function FavoriteWaypointIcon(props: IconProps) {
  return <FavoriteIcon filled={false} {...props} />
}

const markerIcons = {
  dot: CircleDotIcon,
  rest: ArmchairIcon,
  food: CoffeeIcon,
  nature: TreePineIcon,
  favorite: FavoriteWaypointIcon,
} as const

/**
 * Marker style: a collapsed row that opens colour and icon pickers.
 *
 * Both pickers are Astryx `RadioList`s. The options are icon-only, so each item passes `aria-label`
 * to name its radio and renders its swatch or glyph as `startContent`; the visible label string is
 * kept empty so the row is the graphic alone. Astryx hides the label from assistive technology when
 * `aria-label` is present, which is what lets a swatch be a radio without announcing a redundant word.
 */
export function PersonalWaypointAppearanceFields({
  draft,
  onChange,
}: {
  readonly draft: PersonalWaypointDraft
  readonly onChange: (changes: Partial<PersonalWaypointDraft>) => void
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const markerColor = draft.markerColor ?? DEFAULT_PERSONAL_WAYPOINT_MARKER_COLOR
  const markerIcon = draft.markerIcon ?? DEFAULT_PERSONAL_WAYPOINT_MARKER_ICON
  const markerColorLabel = PERSONAL_WAYPOINT_MARKER_COLOR_OPTIONS.find(({ value }) => value === markerColor)?.label ?? markerColor
  const markerIconLabel = PERSONAL_WAYPOINT_MARKER_ICON_OPTIONS.find(({ value }) => value === markerIcon)?.label ?? markerIcon
  const MarkerIcon = markerIcons[markerIcon]

  return <section className="personal-waypoint-appearance" aria-labelledby="personal-waypoint-appearance-label">
    <Button
      className="personal-waypoint-appearance-trigger"
      type="button"
      ariaLabel={`Marker style, ${markerColorLabel} marker, ${markerIconLabel} icon`}
      expanded={isExpanded}
      controls="personal-waypoint-appearance-options"
      onClick={() => setIsExpanded((expanded) => !expanded)}
    >
      <span
        className="personal-waypoint-marker-preview"
        data-color={markerColor}
        aria-hidden="true"
      >
        <MarkerIcon className="personal-waypoint-marker-preview-icon" size={14} />
      </span>
      <span className="personal-waypoint-appearance-copy">
        <span id="personal-waypoint-appearance-label" className="personal-waypoint-appearance-title">Marker style</span>
        <span className="personal-waypoint-appearance-summary" aria-hidden="true">
          {markerColorLabel} · {markerIconLabel}
        </span>
      </span>
      <ChevronDownIcon className="personal-waypoint-appearance-chevron" size={18} aria-hidden />
    </Button>

    <div id="personal-waypoint-appearance-options" className="personal-waypoint-appearance-options" hidden={!isExpanded}>
      <RadioList
        label="Colour"
        value={markerColor}
        orientation="horizontal"
        htmlName="personal-waypoint-marker-color"
        controlClassName="personal-waypoint-color-options personal-waypoint-astryx-radio-list"
        onChange={(value) => onChange({ markerColor: value as typeof markerColor })}
      >
        {PERSONAL_WAYPOINT_MARKER_COLOR_OPTIONS.map(({ value, label }) => (
          <RadioListItem
            key={value}
            label=""
            value={value}
            aria-label={label}
            className="personal-waypoint-color-option"
            startContent={
              <span className="personal-waypoint-color-swatch" data-color={value} aria-hidden="true">
                <CheckIcon className="personal-waypoint-color-check" size={18} />
              </span>
            }
          />
        ))}
      </RadioList>

      <RadioList
        label="Icon"
        value={markerIcon}
        orientation="horizontal"
        htmlName="personal-waypoint-marker-icon"
        controlClassName="personal-waypoint-icon-options personal-waypoint-astryx-radio-list"
        onChange={(value) => onChange({ markerIcon: value as typeof markerIcon })}
      >
        {PERSONAL_WAYPOINT_MARKER_ICON_OPTIONS.map(({ value, label }) => {
          const Icon = markerIcons[value]
          return <RadioListItem
            key={value}
            label=""
            value={value}
            aria-label={label}
            className="personal-waypoint-icon-option"
            startContent={<Icon className="personal-waypoint-choice-icon" size={17} />}
          />
        })}
      </RadioList>
    </div>
  </section>
}
