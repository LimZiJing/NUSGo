import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createTransitIndex } from '../../../domain/transit'
import { createValidTransitNetwork } from '../../../domain/transit/test-fixtures'
import { buildBuildingIndex } from '../../../domain/venue/building-index'
import type { TransitNetworkInput } from '@nusgo/shared/transit/types'
import type { Venue, VenueMap } from '@nusgo/shared/venue/types'
import { exploreReducer, createInitialExploreState } from '../state/explore-state'
import { ExploreContentHarness as ExploreContent } from './explore-content-harness'

const venue: Venue = {
  kind: 'room',
  roomName: 'Seminar Room 3',
  floor: 2,
  location: { x: 103.77, y: 1.3 },
  buildingId: 'com1',
}

const buildings = buildBuildingIndex([
  { id: 'com1', name: 'Computing 1', aliases: [], elementId: 'way/com1', location: { x: 103.77, y: 1.3 }, roomCodePrefixes: ['COM1'], sourceRefs: [] },
  { id: 'as7', name: 'The Shaw Foundation Building', aliases: [], elementId: 'way/as7', location: { x: 103.77, y: 1.3 }, roomCodePrefixes: ['AS7'], sourceRefs: [] },
])

function createNearbyTransitIndex() {
  const network: TransitNetworkInput = createValidTransitNetwork()
  network.routes = [
    { id: 'A1', name: 'A1', color: '#123456', stopIds: ['STOP-A'] },
    { id: 'B1', name: 'B1', color: '#fbbf24', stopIds: ['STOP-B'] },
  ]
  network.stops = [
    {
      id: 'STOP-A',
      longName: 'Central Library Bus Stop',
      shortName: 'Central Library',
      latitude: 1.3002,
      longitude: 103.77,
      services: ['A1', 'PUB:95'],
    },
    {
      id: 'STOP-B',
      longName: 'Yusof Ishak House Bus Stop',
      shortName: 'Yusof Ishak House',
      latitude: 1.3004,
      longitude: 103.77,
      services: ['B1', 'PUB:95'],
    },
    {
      id: 'PUBLIC-ONLY',
      longName: 'Public Bus Only',
      shortName: 'Public Bus Only',
      latitude: 1.3,
      longitude: 103.77,
      services: ['PUB:95'],
    },
  ]
  return createTransitIndex(network)
}

function createVenueDetailState(code: string, selectedVenue: Venue) {
  return exploreReducer(createInitialExploreState(), {
    type: 'select-venue',
    result: { code, venue: selectedVenue },
  })
}

function renderVenueDetails({
  code = 'COM1-0212',
  selectedVenue = venue,
  venues = { [code]: selectedVenue },
  transitIndex = createNearbyTransitIndex(),
  mobileSheet = true,
}: {
  code?: string
  selectedVenue?: Venue
  venues?: VenueMap
  transitIndex?: ReturnType<typeof createNearbyTransitIndex> | null
  mobileSheet?: boolean
} = {}): string {
  return renderToStaticMarkup(
    <ExploreContent
      state={createVenueDetailState(code, selectedVenue)}
      venues={venues}
      buildings={buildings}
      transitIndex={transitIndex}
      onRouteSelect={() => undefined}
      mobileSheet={mobileSheet}
      onQueryChange={() => undefined}
      onKindChange={() => undefined}
      onVenueSelect={() => undefined}
      onOpenBusRoutes={() => undefined}
      onNavigateToVenue={() => undefined}
      onFocusStop={() => undefined}
      onBack={() => undefined}
      onEscape={() => undefined}
    />,
  )
}

describe('ExploreContent venue details', () => {
  it('shows code-first venue identity, building, actions, and nearby stops in order', () => {
    const markup = renderVenueDetails()

    expect(markup).toContain('Nearby bus stops within 250 m')
    expect(markup).toContain('<h3 id="explore-venue-detail-heading"')
    expect(markup).toContain('aria-label="COM1-0212, room"')
    expect(markup).toContain('location-identity-icon--venue')
    expect(markup).toMatch(/<h2 id="explore-content-heading"[^>]*class="visually-hidden">Venue details<\/h2>/)
    expect(markup).toContain('>COM1-0212</h3>')
    expect(markup).toContain('<p class="venue-detail-name recipe-detail-subname recipe-detail-meta">Seminar Room 3</p>')
    expect(markup).not.toContain('(COM1-0212)')
    expect(markup).toContain('venue-detail-building-icon')
    expect(markup).toContain('<span>Floor 2 · Computing 1</span></p>')
    expect(markup).not.toContain('venue-detail-coordinates')
    expect(markup).not.toContain('venue-detail-pin-icon')
    expect(markup).not.toContain('1.300000, 103.770000')
    expect(markup.indexOf('explore-venue-detail-heading'))
      .toBeLessThan(markup.indexOf('venue-detail-name'))
    expect(markup.indexOf('venue-detail-name'))
      .toBeLessThan(markup.indexOf('venue-detail-location'))
    expect(markup.indexOf('venue-detail-location'))
      .toBeLessThan(markup.indexOf('venue-detail-actions'))
    expect(markup.indexOf('venue-detail-actions'))
      .toBeLessThan(markup.indexOf('Nearby bus stops'))
  })

  it.each([
    [-1, 'Basement 1'],
    [0, 'Ground floor'],
    [1, 'Floor 1'],
  ])('shows floor %i as %s in venue details', (floor, label) => {
    const markup = renderVenueDetails({
      selectedVenue: { ...venue, floor },
    })

    expect(markup).toContain(`<span>${label} · Computing 1</span></p>`)
  })

  it('omits nearby stops and disables navigation for a venue without coordinates', () => {
    const unlocatedVenue: Venue = { kind: 'room', roomName: 'Tutorial Room', buildingId: 'as7' }
    const markup = renderVenueDetails({
      code: 'AS7-0214',
      selectedVenue: unlocatedVenue,
      venues: { 'AS7-0214': unlocatedVenue },
    })

    expect(markup).toContain('<span>The Shaw Foundation Building</span></p>')
    expect(markup).not.toContain('venue-detail-coordinates')
    expect(markup).not.toContain('Nearby bus stops')
    expect(markup).toContain('disabled=""')
  })

  it('omits the floor and building line when neither is confirmed', () => {
    const unknownVenue: Venue = {
      kind: 'room',
      roomName: 'Unknown room',
      floor: null,
      location: { x: 103.77, y: 1.3 },
    }
    const markup = renderVenueDetails({
      code: 'UNKNOWN-0101',
      selectedVenue: unknownVenue,
      venues: { 'UNKNOWN-0101': unknownVenue },
    })

    expect(markup).not.toContain('venue-detail-location')
  })

  it('links to NUSMods with its local logo', () => {
    const markup = renderVenueDetails()

    expect(markup).toContain('href="https://nusmods.com/venues/COM1-0212"')
    expect(markup).toContain('target="_blank"')
    expect(markup).toContain('rel="noreferrer"')
    expect(markup).toContain('<span>View in</span>')
    expect(markup).toMatch(/<img src="[^"]*nusmods-logo\.svg" alt="NUSMods"\/>/)
  })

  it('shows Food as a named destination with navigation and no room or NUSMods details', () => {
    const food: Venue = {
      kind: 'food',
      name: 'YIH (Central Square)',
      foodType: 'canteen',
      location: { x: 103.77477, y: 1.2985 },
    }
    const markup = renderVenueDetails({ code: 'yih-central-square', selectedVenue: food })

    expect(markup).toContain('aria-label="YIH (Central Square), Canteen"')
    expect(markup).toContain('location-identity-icon--food')
    expect(markup).toContain('>YIH (Central Square)</h3>')
    expect(markup).toContain('<p class="venue-detail-name recipe-detail-subname recipe-detail-meta">Canteen</p>')
    expect(markup).toContain('<span>Navigate</span>')
    expect(markup).not.toContain('venue-detail-location')
    expect(markup).not.toContain('View in')
    expect(markup).toContain('Nearby bus stops within 250 m')
  })

  it('renders nearby buttons with internal route badges and excludes public services', () => {
    const markup = renderVenueDetails()

    expect(markup).toContain('aria-label="Nearby bus stop Central Library Bus Stop, code STOP-A, services A1. View stop details"')
    expect(markup).toContain('location-identity-icon--stop')
    expect(markup).toContain('data-stop-id="STOP-A"')
    expect(markup).toContain('data-service-id="A1"')
    expect(markup).toContain('background-color:#123456;color:#ffffff')
    expect(markup).toContain('background-color:#fbbf24;color:#000000')
    expect(markup).not.toContain('PUB:95')
    expect(markup).not.toContain('Public Bus Only')
  })

  it('shows an empty state when no bus stops qualify', () => {
    const markup = renderVenueDetails({ transitIndex: createTransitIndex(createValidTransitNetwork()) })

    expect(markup).toContain('No NUS bus stops within 250 m.')
  })

  it('uses the shared detail card and equal-width pill actions on desktop', () => {
    const markup = renderVenueDetails({ mobileSheet: false })

    expect(markup).toContain('class="recipe-card recipe-detail-card venue-detail-card"')
    expect(markup).toContain('class="recipe-detail-header venue-detail-header"')
    expect(markup).toContain('class="venue-detail-actions recipe-detail-actions"')
    expect(markup).toContain('class="venue-detail-action venue-detail-nusmods recipe-detail-action"')
    expect(markup).toContain('<span>Navigate</span>')
    expect(markup).toContain('<span>View in</span>')
    expect(markup).toMatch(/<img src="[^"]*nusmods-logo\.svg" alt="NUSMods"\/>/)
    expect(markup).toContain('Nearby bus stops')
    expect(markup).not.toContain('Browse bus routes')
  })
})
