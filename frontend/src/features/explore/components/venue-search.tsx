import { useMemo, useState, type MouseEvent, type RefObject } from 'react'
import type { VenueSearchResult } from '../../../domain/venue/search'
import {
  browseExploreByKind,
  searchExplore,
  type ExploreSearchKind,
  type ExploreSearchResult,
} from '../../../domain/venue/explore-search'
import { getVenueSearchPresentation } from '../../../domain/venue/search'
import { EMPTY_BUILDING_INDEX, describeBuildingEntry, type BuildingIndex } from '../../../domain/venue/building-index'
import type { BuildingVenueLinks } from '../../../domain/venue/building-links'
import type { TransitIndex } from '../../../domain/transit'
import type { TransitStop } from '@nusgo/shared/transit/types'
import type { VenueMap } from '@nusgo/shared/venue/types'
import { BuildingIcon, BusIcon, CloseIcon, CookingPotIcon, RoomIcon, SearchIcon } from '../../../ui/icons'
import { Button, IconButton } from '../../../ui/button'
import { Chip } from '../../../ui/chip'
import { ScrollArea } from '../../../ui/scroll-area'
import { SearchField } from '../../../ui/search-field'
import { SkeletonRows } from '../../../ui/skeleton'
import { VenueIcon } from '../../../ui/venue-icon'

/** Short name and ID as secondary text, shown only when the short name differs from the ID. */
function getStopSecondaryText(stop: TransitStop): string | null {
  const shortName = stop.shortName.trim()
  if (!shortName || shortName.toLocaleLowerCase() === stop.id.trim().toLocaleLowerCase()) return null
  return `${shortName}, ${stop.id}`
}

const KIND_SHORTCUTS: readonly {
  readonly kind: ExploreSearchKind
  readonly label: string
  readonly Icon: typeof RoomIcon
  readonly iconClassName: string
}[] = [
  { kind: 'room', label: 'Rooms', Icon: RoomIcon, iconClassName: 'location-identity-icon location-identity-icon--venue' },
  { kind: 'food', label: 'Food', Icon: CookingPotIcon, iconClassName: 'location-identity-icon location-identity-icon--food' },
  { kind: 'building', label: 'Buildings', Icon: BuildingIcon, iconClassName: 'location-identity-icon location-identity-icon--building' },
  { kind: 'stop', label: 'Bus stops', Icon: BusIcon, iconClassName: 'location-identity-icon location-identity-icon--stop' },
]

interface VenueSearchProps {
  readonly venues: VenueMap | null
  readonly buildings: BuildingIndex | null
  readonly buildingLinks: BuildingVenueLinks
  readonly transitIndex?: TransitIndex | null
  readonly query: string
  readonly minimized: boolean
  readonly loading?: boolean
  readonly inputRef: RefObject<HTMLInputElement | null>
  readonly onRestore?: () => void
  readonly onSearchFocus?: () => void
  readonly onQueryChange: (query: string) => void
  readonly onSelect: (result: VenueSearchResult, event: MouseEvent<HTMLButtonElement>) => void
  readonly onBuildingSelect: (buildingId: string, event: MouseEvent<HTMLButtonElement>) => void
  readonly onStopSelect?: (stopId: string, event: MouseEvent<HTMLButtonElement>) => void
}

export function VenueSearch({
  venues,
  buildings,
  buildingLinks,
  transitIndex = null,
  query,
  minimized,
  loading = false,
  inputRef,
  onRestore,
  onSearchFocus,
  onQueryChange,
  onSelect,
  onBuildingSelect,
  onStopSelect,
}: VenueSearchProps) {
  const [kindFilter, setKindFilter] = useState<ExploreSearchKind | null>(null)
  const hasQuery = query.trim().length > 0

  const searchState = useMemo((): { results: ExploreSearchResult[]; failed: boolean } => {
    if (!venues) return { results: [], failed: false }

    try {
      const sources = { venues, buildings: buildings ?? EMPTY_BUILDING_INDEX, links: buildingLinks, stops: transitIndex }
      const results = hasQuery
        ? searchExplore(sources, query)
        : kindFilter
          ? browseExploreByKind(sources, kindFilter)
          : []
      return {
        results,
        failed: false,
      }
    } catch (error) {
      // Venue data is independent from bus route browsing, so search failures leave route controls available.
      console.error('Venue search failed:', error)
      return { results: [], failed: true }
    }
  }, [query, hasQuery, kindFilter, venues, buildings, buildingLinks, transitIndex])

  const renderResult = (item: ExploreSearchResult) => {
    if (item.kind === 'stop') {
      const { stop } = item
      const secondary = getStopSecondaryText(stop)
      return (
        <Button
          className="recipe-card explore-content-result"
          data-focus-id={`stop-result-${stop.id}`}
          type="button"
          key={`stop:${stop.id}`}
          onClick={(event) => onStopSelect?.(stop.id, event)}
          ariaLabel={`${stop.longName}, bus stop, code ${stop.id}`}
        >
          <span className="explore-content-result-identity">
            <BusIcon className="location-identity-icon location-identity-icon--stop" />
            <strong>{stop.longName}</strong>
          </span>
          {secondary && <span>{secondary}</span>}
        </Button>
      )
    }
    if (item.kind === 'building') {
      const { entry } = item
      const secondary = describeBuildingEntry(entry)
      return (
        <Button
          className="recipe-card explore-content-result"
          data-focus-id={`building-result-${entry.id}`}
          type="button"
          key={`building:${entry.id}`}
          onClick={(event) => onBuildingSelect(entry.id, event)}
          ariaLabel={secondary ? `${entry.name}, building, ${secondary}` : `${entry.name}, building`}
        >
          <span className="explore-content-result-identity">
            <BuildingIcon className="location-identity-icon location-identity-icon--building" />
            <strong>{entry.name}</strong>
          </span>
          {secondary && <span>{secondary}</span>}
        </Button>
      )
    }
    const { result } = item
    const presentation = getVenueSearchPresentation(result.code, result.venue)
    const isFood = result.venue.kind === 'food'
    return (
      <Button
        className="recipe-card explore-content-result"
        data-focus-id={`venue-result-${result.code}`}
        type="button"
        key={`venue:${result.code}`}
        onClick={(event) => onSelect(result, event)}
        ariaLabel={isFood
          ? `${presentation.title}, ${presentation.detail}`
          : `${result.code}, room, ${result.venue.kind === 'room' ? result.venue.roomName : ''}`}
      >
        <span className="explore-content-result-identity">
          <VenueIcon venue={result.venue} />
          <strong>{presentation.title}</strong>
        </span>
        <span>{presentation.detail}</span>
      </Button>
    )
  }

  const showResults = hasQuery || kindFilter !== null
  const activeLabel = kindFilter
    ? KIND_SHORTCUTS.find(({ kind }) => kind === kindFilter)?.label
    : null

  return (
    <div id="explore-content-panel" className="explore-content-panel">
      <div className="explore-content-search-row">
        <SearchField
          id="explore-venue-search-input"
          aria-labelledby="explore-content-heading"
          placeholder="Search venues or bus stops"
          value={query}
          inputRef={inputRef}
          onFocus={() => {
            if (minimized) onRestore?.()
            onSearchFocus?.()
          }}
          onChange={(event) => {
            const nextQuery = event.target.value
            if (nextQuery.trim()) setKindFilter(null)
            onQueryChange(nextQuery)
          }}
          autoComplete="off"
        />
        {query && (
          <IconButton
            variant="plain"
            className="explore-content-search-clear"
            label="Clear search"
            icon={<CloseIcon />}
            onClick={() => {
              onQueryChange('')
              inputRef.current?.focus()
            }}
          />
        )}
      </div>
      {venues && !searchState.failed && !hasQuery && !minimized && (
        <div className="recipe-chip-row explore-content-shortcuts" role="group" aria-label="Browse by kind">
          {KIND_SHORTCUTS.map(({ kind, label, Icon, iconClassName }) => (
            <Chip
              key={kind}
              className="explore-content-shortcut"
              label={label}
              leading={<Icon className={iconClassName} />}
              pressed={kindFilter === kind}
              onClick={() => setKindFilter((current) => current === kind ? null : kind)}
            />
          ))}
        </div>
      )}
      <div className="navigation-panel-content explore-content-search-body">
        {!venues && loading && !searchState.failed ? (
          <ScrollArea
            className="navigation-panel-scroll-content explore-content-results explore-content-results--loading"
            aria-busy="true"
          >
            <SkeletonRows variant="result" count={5} />
          </ScrollArea>
        ) : !venues || searchState.failed ? (
          <p className="recipe-status-row explore-content-status" role="status" aria-live="polite">
            Find venue is unavailable right now. Bus route browsing is still available.
          </p>
        ) : showResults ? (
          <ScrollArea
            className="navigation-panel-scroll-content explore-content-results"
            role="group"
            aria-label={activeLabel ? `${activeLabel} results` : 'Find venue results'}
          >
            {searchState.results.length > 0 ? (
              searchState.results.map(renderResult)
            ) : (
              <p className="recipe-status-row explore-content-status" role="status" aria-live="polite">
                {activeLabel ? `No ${activeLabel.toLocaleLowerCase()} available.` : 'No matching venues or bus stops.'}
              </p>
            )}
          </ScrollArea>
        ) : (
          <div className="explore-content-search-prompt">
            <SearchIcon />
            <p>Search for a venue or bus stop</p>
          </div>
        )}
      </div>
    </div>
  )
}
