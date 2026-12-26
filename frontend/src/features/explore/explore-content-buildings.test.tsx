import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Building } from '@nusgo/shared/venue/buildings'
import type { TransitNetworkInput } from '@nusgo/shared/transit/types'
import type { VenueMap } from '@nusgo/shared/venue/types'
import { createTransitIndex } from '../../domain/transit'
import { createValidTransitNetwork } from '../../domain/transit/test-fixtures.ts'
import { buildBuildingIndex } from '../../domain/venue/building-index'
import { ExploreContentHarness as ExploreContent } from './components/explore-content-harness.tsx'
import { createInitialExploreState, exploreReducer, type ExploreState } from './state/explore-state.ts'

function building(overrides: Partial<Building> & Pick<Building, 'id' | 'name'>): Building {
  return {
    aliases: [],
    elementId: `way/${overrides.id}`,
    location: { x: 103.77, y: 1.3 },
    locationKind: 'centroid',
    roomCodePrefixes: [],
    sourceRefs: [],
    ...overrides,
  }
}

const buildings = buildBuildingIndex([
  building({ id: 'com1', name: 'COM1', aliases: ['COM 1'], address: '13 Computing Drive', roomCodePrefixes: ['COM1'] }),
  building({ id: 'lt-17', name: 'LT 17', aliases: ['LT17'], roomCodePrefixes: ['LT17'] }),
  building({ id: 'saga-1', name: 'Saga College', groupKey: 'saga', address: '8 College Avenue West', roomCodePrefixes: ['RC1'] }),
  building({ id: 'saga-2', name: 'Saga College', groupKey: 'saga', address: '10 College Avenue West', roomCodePrefixes: ['RC1'] }),
  building({ id: 'elm-1', name: 'Elm College', groupKey: 'elm', address: '3 Elm Road' }),
  building({ id: 'elm-2', name: 'Elm College', groupKey: 'elm', address: '3 Elm Road' }),
  building({ id: 'elm-3', name: 'Elm College', groupKey: 'elm', address: '3 Elm Road' }),
  building({ id: 'helix-house', name: 'Helix House', groupKey: 'helix-house', groupRole: 'entrance', address: "37 Prince George's Park" }),
  building({ id: 'helix-15-17', name: 'Helix House', groupKey: 'helix-house', partLabel: 'Blocks 15-17', blocks: ['15', '16', '17'], address: "37 Prince George's Park" }),
  building({ id: 'helix-18-19', name: 'Helix House', groupKey: 'helix-house', partLabel: 'Blocks 18-19', blocks: ['18', '19'], address: "37 Prince George's Park" }),
], undefined, [{ venueCode: 'LT17', name: 'Lecture Theatre 17', buildingId: 'lt-17' }])
const venues: VenueMap = {
  'COM1-0210': { kind: 'room', roomName: 'Seminar Room 10', floor: 2, location: { x: 103.77, y: 1.3 }, buildingId: 'com1' },
  'COM1-0211': { kind: 'room', roomName: 'Seminar Room 11', floor: 2, location: { x: 103.77, y: 1.3 }, buildingId: 'com1' },
  'RC1-01-01': { kind: 'room', roomName: 'Saga classroom', floor: 1, location: { x: 103.77, y: 1.3 }, buildingId: 'saga' },
}

function createNearbyTransitIndex() {
  const network: TransitNetworkInput = createValidTransitNetwork()
  network.routes = [{ id: 'A1', name: 'A1', color: '#123456', stopIds: ['STOP-A'] }]
  network.stops = [{
    id: 'STOP-A',
    longName: 'COM1 Bus Stop',
    shortName: 'COM1',
    latitude: 1.3002,
    longitude: 103.77,
    services: ['A1'],
  }]
  return createTransitIndex(network)
}

function render(state: ExploreState): string {
  return renderToStaticMarkup(
    <ExploreContent
      state={state}
      venues={venues}
      buildings={buildings}
      transitIndex={createNearbyTransitIndex()}
      onRouteSelect={() => undefined}
      onQueryChange={() => undefined}
      onKindChange={() => undefined}
      onVenueSelect={() => undefined}
      onBuildingSelect={() => undefined}
      onNavigateToBuilding={() => undefined}
      onOpenBusRoutes={() => undefined}
      onBack={() => undefined}
      onEscape={() => undefined}
    />,
  )
}

const searching = (query: string): ExploreState => ({
  ...createInitialExploreState(),
  mode: 'venue-search',
  query,
})

const viewing = (buildingId: string): ExploreState => exploreReducer(
  createInitialExploreState(),
  { type: 'select-building', buildingId },
)

describe('ExploreContent search with buildings', () => {
  it('lists a building ahead of its rooms with an accessible building label', () => {
    const markup = render(searching('com1'))

    expect(markup).toContain('aria-label="COM1, building, 13 Computing Drive"')
    expect(markup.indexOf('building-result-com1')).toBeLessThan(markup.indexOf('venue-result-COM1-0210'))
    expect(markup).toContain('aria-label="COM1-0210, room, Seminar Room 10"')
  })

  it('marks buildings and rooms with different icons', () => {
    const markup = render(searching('com1'))
    const buildingRow = markup.slice(markup.indexOf('building-result-com1'), markup.indexOf('venue-result-COM1-0210'))
    const roomRow = markup.slice(markup.indexOf('venue-result-COM1-0210'), markup.indexOf('venue-result-COM1-0211'))

    expect(buildingRow).toContain('lucide-building-2')
    expect(roomRow).toContain('lucide-door-open')
    expect(roomRow).not.toContain('lucide-building-2')
  })

  it('shows a repeated-name group as one result and a whole-building venue only as its building', () => {
    const group = render(searching('saga'))
    const theatre = render(searching('lecture theatre 17'))

    expect(group.match(/building-result-/g)).toHaveLength(1)
    expect(group).toContain('2 buildings')
    expect(theatre).toContain('building-result-lt-17')
    expect(theatre).not.toContain('venue-result-LT17')
  })
})

describe('ExploreContent building details', () => {
  it('shows the name, address, room count and nearby stops, with no NUSMods link', () => {
    const markup = render(viewing('com1'))

    expect(markup).toContain('aria-label="COM1, building"')
    expect(markup).toContain('13 Computing Drive')
    expect(markup).toContain('2 rooms')
    expect(markup).toContain('Nearby bus stops within 250 m')
    expect(markup).toContain('COM1 Bus Stop')
    expect(markup).not.toContain('nusmods')
    expect(markup).not.toContain('NUSMods')
  })

  it('lists every part of a repeated-name group', () => {
    const markup = render(viewing('saga'))

    expect(markup).toContain('aria-label="Saga College, building"')
    expect(markup).toContain('Part 1 · 8 College Avenue West')
    expect(markup).toContain('Part 2 · 10 College Avenue West')
    expect(markup).toContain('1 room')
    expect(markup).not.toContain('1 rooms')
  })

  it('states a shared group address once instead of repeating it for every part', () => {
    const markup = render(viewing('elm'))

    expect(markup.match(/3 Elm Road/g)).toHaveLength(1)
    expect(markup).not.toContain('Part 1')
    expect(markup).toContain('3 buildings, each marked on the map.')
  })

  it('uses the room icon for a selected venue and the building icon for its building line', () => {
    const state = exploreReducer(
      createInitialExploreState(),
      { type: 'select-venue', result: { code: 'COM1-0210', venue: venues['COM1-0210'] } },
    )
    const markup = render(state)
    const identity = markup.slice(markup.indexOf('venue-detail-identity'))
    const header = identity.slice(0, identity.indexOf('venue-detail-actions'))

    expect(header).toContain('lucide-door-open')
    expect(header).toContain('lucide-building-2')
  })

  it('never describes the location as an entrance', () => {
    expect(render(viewing('com1')).toLowerCase()).not.toContain('entrance')
  })
})

describe('ExploreContent labelled building groups', () => {
  it('shows one search row with the building count and block range', () => {
    const markup = render(searching('helix'))

    expect(markup.match(/building-result-/g)).toHaveLength(1)
    expect(markup).toContain('2 buildings · Blocks 15-19')
  })

  it('finds the group by block number', () => {
    expect(render(searching('block 16'))).toContain('building-result-helix-house')
  })

  it('offers a building select that starts closed on all buildings', () => {
    const markup = render(viewing('helix-house'))

    expect(markup).toContain('>Building</label>')
    expect(markup).toContain('aria-haspopup="listbox"')
    expect(markup).toContain('aria-expanded="false"')
    expect(markup).toContain('class="select-trigger-value" id=')
    expect(markup).toContain('>All buildings</span>')
    expect(markup).not.toContain('role="listbox"')
    expect(markup).toContain('Rooms and facilities are not added yet.')
  })
})
