// @vitest-environment jsdom
import type { ReactElement } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createTransitIndex } from '../../../domain/transit'
import { createValidTransitNetwork } from '../../../domain/transit/test-fixtures'
import type { Path } from '@nusgo/shared/routing/path'
import type { ScoredPathCandidate } from '@nusgo/shared/routing/path'
import { buildBuildingIndex } from '../../../domain/venue/building-index'
import { getJourneyCompactSummary, getJourneyOptionDetail, getJourneyTimelineEntries } from '../data/journey-display-data'
import { JourneyResults } from './journey-results'

const network = createValidTransitNetwork()
network.routes[0].stopIds = ['STOP-A', 'STOP-MID', 'STOP-B']
network.stops.push({
  id: 'STOP-MID',
  longName: 'Middle Stop',
  shortName: 'MID',
  latitude: 1.05,
  longitude: 103.05,
  services: ['A1'],
  opposite: null,
})
const networkIndex = createTransitIndex(network)
const route = networkIndex.routes[0]
const boardingStopId = route.stopIds[0]
const alightingStopId = route.stopIds[2]

const path: Path = {
  origin: { kind: 'venue', id: 'ORIGIN' },
  destination: { kind: 'venue', id: 'DESTINATION' },
  legs: [
    {
      mode: 'walking',
      from: { kind: 'venue', id: 'ORIGIN' },
      to: { kind: 'stop', id: boardingStopId },
      durationSeconds: 90,
      distanceMeters: 120,
      geometry: { type: 'LineString', coordinates: [[103, 1], [103.01, 1.01]] },
    },
    {
      mode: 'shuttle',
      from: { kind: 'stop', id: boardingStopId },
      to: { kind: 'stop', id: alightingStopId },
      durationSeconds: 300,
      distanceMeters: 2200,
      geometry: { type: 'LineString', coordinates: [[103.01, 1.01], [103.1, 1.1]] },
      routeId: route.id,
      boardingStopId,
      alightingStopId,
      waitingSeconds: 0,
      rideSeconds: 300,
    },
    {
      mode: 'walking',
      from: { kind: 'stop', id: alightingStopId },
      to: { kind: 'venue', id: 'DESTINATION' },
      durationSeconds: 180,
      distanceMeters: 250,
      geometry: { type: 'LineString', coordinates: [[103.1, 1.1], [103.2, 1.2]] },
    },
  ],
  totalDurationSeconds: 570,
  totalDistanceMeters: 2570,
  estimateStatus: 'estimated',
  planningQuality: 'exact',
}

function scoreJourney(candidatePath: Path, candidateKey = 'test-candidate'): ScoredPathCandidate {
  let busBoardings = 0
  let adjustedDurationSeconds = 0
  for (const leg of candidatePath.legs) {
    if (leg.mode === 'walking') {
      adjustedDurationSeconds += leg.durationSeconds / 0.8
    } else {
      adjustedDurationSeconds += leg.durationSeconds / (busBoardings > 0 ? 0.9 : 1)
      busBoardings += 1
    }
  }
  return {
    candidateKey,
    path: candidatePath,
    adjustedDurationSeconds,
    score: adjustedDurationSeconds === 0 ? Number.POSITIVE_INFINITY : 1 / adjustedDurationSeconds,
  }
}

const venues = {
  ORIGIN: { kind: 'room' as const, roomName: 'Origin venue', location: { x: 103, y: 1 } },
  DESTINATION: { kind: 'room' as const, roomName: 'Destination venue', location: { x: 103.1, y: 1.1 } },
}

// Cards start collapsed, so open the selected one before reading its timeline markup.
function renderExpandedMarkup(element: ReactElement): string {
  const { container, unmount } = render(element)
  const selected = container.querySelector<HTMLElement>('.journey-option-summary[aria-current="true"]')
  if (selected) fireEvent.click(selected)
  const markup = container.innerHTML
  unmount()
  return markup
}

function renderJourneyWithWaitingSeconds(waitingSeconds: number): string {
  const busLeg = path.legs[1]
  if (!busLeg || busLeg.mode !== 'shuttle') {
    throw new Error('Test journey is missing its bus leg')
  }

  return renderExpandedMarkup(
    <JourneyResults
      state={{
        status: 'ready',
        path: {
          ...path,
          legs: [
            path.legs[0],
            {
              ...busLeg,
              waitingSeconds,
              durationSeconds: waitingSeconds + busLeg.rideSeconds,
            },
            path.legs[2],
          ],
          totalDurationSeconds: path.totalDurationSeconds + waitingSeconds,
        },
        candidates: [scoreJourney({
          ...path,
          legs: [
            path.legs[0],
            {
              ...busLeg,
              waitingSeconds,
              durationSeconds: waitingSeconds + busLeg.rideSeconds,
            },
            path.legs[2],
          ],
          totalDurationSeconds: path.totalDurationSeconds + waitingSeconds,
        })],
        error: null,
      }}
      venues={venues}
      networkIndex={networkIndex}
    />,
  )
}

describe('JourneyResults', () => {
  it('shows the estimated Journey totals and ordered walking and bus details', () => {
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{ status: 'ready', path, candidates: [scoreJourney(path)], error: null }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    expect(markup).toContain('Recommended')
    expect(markup).not.toContain('Alternative 2')
    expect(markup).toContain('10 min')
    expect(markup).toContain('Bus arriving now · Walk 5 min')
    expect(markup).not.toContain('Total distance')
    expect(markup).not.toMatch(/\b\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}\b/)
    expect(markup).toContain('Walk')
    expect(markup).toContain('journey-walking-icon')
    expect(markup).toContain(`>${route.name}<`)
    expect(markup).toContain('journey-bus-icon')
    expect(markup).toContain('journey-disclosure-chevron')
    expect(markup).toContain(`aria-label="${route.name}, show bus stops"`)
    expect(markup).toContain('journey-stop-marker')
    expect(markup).toContain('>MID</span>')
    expect(markup).not.toContain('Middle Stop')
    expect(markup).toContain(`--journey-route-color: ${route.color}`)
    expect(markup).toContain('Due now · 5 min ride')
    // The trip card names both ends, so the timeline starts and ends on a leg.
    expect(markup).not.toContain('Origin venue')
    expect(markup).not.toContain('Destination venue')
    expect(markup).toContain('location-identity-icon--stop')
    expect(markup).toContain('aria-label="Stop A, bus stop"')
    expect(markup).toContain('aria-label="MID, bus stop, code STOP-MID"')
    expect(markup).toContain('aria-label="Journey details"')
    expect(markup).not.toContain('Board')
    expect(markup).not.toContain('Alight')
    expect(markup).not.toContain('Stops:')
    expect(markup).not.toContain('journey-option-endpoint-arrow')
    expect(markup).not.toContain('not guaranteed arrival times')
  })

  it('does not show a walking-only travel-time disclaimer', () => {
    const walkingPath: Path = {
      origin: path.origin,
      destination: path.destination,
      legs: [{
        mode: 'walking',
        from: path.origin,
        to: path.destination,
        durationSeconds: 600,
        distanceMeters: 4200,
        geometry: { type: 'LineString', coordinates: [[103, 1], [103.2, 1.2]] },
      }],
      totalDurationSeconds: 600,
      totalDistanceMeters: 4200,
      estimateStatus: 'estimated',
      planningQuality: 'exact',
    }
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{ status: 'ready', path: walkingPath, candidates: [scoreJourney(walkingPath)], error: null }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    expect(markup).not.toContain('Travel times are estimates, not guaranteed arrival times.')
  })

  it('renders every Journey chosen from the candidate pool as an ordered Plan option', () => {
    const walkingAlternative: Path = {
      origin: path.origin,
      destination: path.destination,
      legs: [{
        mode: 'walking',
        from: path.origin,
        to: path.destination,
        durationSeconds: 600,
        distanceMeters: 4200,
        geometry: { type: 'LineString', coordinates: [[103, 1], [103.2, 1.2]] },
      }],
      totalDurationSeconds: 600,
      totalDistanceMeters: 4200,
      estimateStatus: 'estimated',
      planningQuality: 'exact',
    }
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{
          status: 'ready',
          path,
          candidates: [
            scoreJourney(walkingAlternative, 'walking-alternative'),
            scoreJourney(path, 'bus-recommendation'),
          ],
          error: null,
        }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    expect(markup).toContain('aria-label="Journey options"')
    expect(markup).toContain('Recommended')
    expect(markup).not.toContain('Alternative 2')
    expect(markup.match(/class="button recipe-list-row recipe-list-row--grouped journey-option-summary"/g)).toHaveLength(2)
    expect(markup.match(/class="recipe-card journey-result(?: journey-result-selected)?"/g)).toHaveLength(2)
  })

  it('renders recommendation and mode headers for each option without departure-arrival ranges', () => {
    const walkingPath: Path = {
      ...path,
      legs: [{
        mode: 'walking',
        from: path.origin,
        to: path.destination,
        durationSeconds: 600,
        distanceMeters: 4200,
        geometry: { type: 'LineString', coordinates: [[103, 1], [103.2, 1.2]] },
      }],
      totalDurationSeconds: 600,
      totalDistanceMeters: 4200,
    }
    const busLeg = path.legs.find((leg) => leg.mode === 'shuttle')
    if (!busLeg || busLeg.mode !== 'shuttle') {
      throw new Error('Test journey is missing its bus leg')
    }
    const transferPath: Path = {
      ...path,
      legs: [
        busLeg,
        {
          ...busLeg,
          from: busLeg.to,
          to: busLeg.from,
          boardingStopId: busLeg.alightingStopId,
          alightingStopId: busLeg.boardingStopId,
        },
      ],
      totalDurationSeconds: busLeg.durationSeconds * 2,
      totalDistanceMeters: busLeg.distanceMeters * 2,
    }
    const options = [
      scoreJourney(walkingPath, 'walking-recommendation'),
      scoreJourney(path, 'direct-bus'),
      scoreJourney(transferPath, 'one-transfer'),
      scoreJourney(walkingPath, 'walking-alternative'),
    ]
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{
          status: 'ready',
          path: walkingPath,
          candidates: options,
          displayedCandidates: options,
          selectedCandidateKey: 'walking-alternative',
          error: null,
        }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    const parsed = new DOMParser().parseFromString(markup, 'text/html')
    const [recommended, direct, transfer, walking] = Array.from(
      parsed.querySelectorAll('.journey-option-summary'),
    )
    expect(recommended?.querySelector('.journey-option-heading-recommended')?.textContent).toBe('Recommended')
    expect(recommended?.querySelector('.journey-option-heading-qualifier')?.textContent).toBe('Walking')
    expect(direct?.querySelector('.journey-option-heading-neutral')?.textContent).toBe('Direct bus')
    expect(transfer?.querySelector('.journey-option-heading-neutral')?.textContent).toBe('1 transfer')
    expect(walking?.querySelector('.journey-option-heading-neutral')?.textContent).toBe('Walking')
    expect(recommended?.getAttribute('aria-expanded')).toBe('false')
    expect(walking?.getAttribute('aria-expanded')).toBe('true')
    for (const option of [recommended, direct, transfer, walking]) {
      expect(option?.querySelector('.journey-option-times')).toBeNull()
      expect(option?.textContent).not.toMatch(/\b\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}\b/)
      expect(option?.querySelector('.journey-option-duration')).toBeTruthy()
      expect(option?.querySelector('.disclosure-chevron')).toBeTruthy()
      expect(option?.querySelector('.journey-option-summary-bottomline')).toBeTruthy()
    }
  })

  it('shows one accessible expanded option and keeps the first-ranked option in recommendation position', async () => {
    const walkingAlternative: Path = {
      origin: path.origin,
      destination: path.destination,
      legs: [{
        mode: 'walking',
        from: path.origin,
        to: path.destination,
        durationSeconds: 600,
        distanceMeters: 4200,
        geometry: { type: 'LineString', coordinates: [[103, 1], [103.2, 1.2]] },
      }],
      totalDurationSeconds: 600,
      totalDistanceMeters: 4200,
      estimateStatus: 'estimated',
      planningQuality: 'exact',
    }
    const options = [
      scoreJourney(path, 'bus-recommendation'),
      scoreJourney(walkingAlternative, 'walking-alternative'),
    ]
    const onSelectCandidate = vi.fn()
    const user = userEvent.setup()
    const view = render(
      <JourneyResults
        state={{
          status: 'ready',
          path,
          candidates: options,
          displayedCandidates: options,
          selectedCandidateKey: 'bus-recommendation',
          error: null,
        }}
        venues={venues}
        networkIndex={networkIndex}
        onSelectCandidate={onSelectCandidate}
      />,
    )

    const [firstOptionButton, secondOptionButton] = screen.getAllByRole('button')
    // Cards start collapsed even though the first is selected on the map.
    expect(firstOptionButton.getAttribute('aria-expanded')).toBe('false')
    expect(secondOptionButton.getAttribute('aria-expanded')).toBe('false')
    expect(secondOptionButton.getAttribute('aria-controls')).toBe('journey-option-details-2')
    expect(firstOptionButton.textContent).toContain('Recommended')
    expect(firstOptionButton.textContent).not.toMatch(/\b\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}\b/)
    expect(firstOptionButton.textContent).not.toContain('Depart')
    expect(firstOptionButton.textContent).not.toContain('Arrive')
    expect(firstOptionButton.textContent).not.toContain('Origin venue')
    expect(firstOptionButton.textContent).not.toContain('Destination venue')
    expect(firstOptionButton.textContent).toContain('10 min')
    expect(firstOptionButton.textContent).toContain('Walk 5 min')
    const summaryBottomRow = firstOptionButton.querySelector('.journey-option-summary-bottomline')
    expect(summaryBottomRow?.children[0]?.classList.contains('journey-option-heading-labels')).toBe(true)
    expect(summaryBottomRow?.children[1]?.classList.contains('journey-option-detail')).toBe(true)
    expect(firstOptionButton.querySelector('.journey-option-estimate .journey-option-modes')).toBeTruthy()
    expect(firstOptionButton.getAttribute('aria-current')).toBe('true')
    expect(firstOptionButton.querySelector('.disclosure-chevron')?.getAttribute('data-expanded')).toBe('false')
    expect(secondOptionButton.querySelector('.disclosure-chevron')?.getAttribute('data-expanded')).toBe('false')
    expect(screen.getByRole('img', { name: /Journey modes: Walk, .* bus, Walk/ })).toBeTruthy()
    expect(screen.getByText('Recommended')).toBeTruthy()
    expect(screen.getByText('Walking')).toBeTruthy()
    expect(screen.queryByText('Alternative 2')).toBeNull()

    await user.tab()
    expect(document.activeElement).toBe(firstOptionButton)
    await user.keyboard('{Enter}')
    expect(onSelectCandidate).toHaveBeenCalledWith('bus-recommendation')
    expect(firstOptionButton.getAttribute('aria-expanded')).toBe('true')
    // The collapse control, then the timeline's stop disclosure, come before the next option.
    await user.tab()
    const collapseButton = screen.getByRole('button', { name: 'Collapse journey 1 details' })
    expect(document.activeElement).toBe(collapseButton)
    expect(collapseButton.getAttribute('aria-label')).toBeNull()
    await user.tab()
    await user.tab()
    expect(document.activeElement).toBe(secondOptionButton)
    await user.keyboard(' ')
    expect(onSelectCandidate).toHaveBeenLastCalledWith('walking-alternative')
    await user.click(secondOptionButton)
    expect(onSelectCandidate).toHaveBeenLastCalledWith('walking-alternative')

    view.rerender(
      <JourneyResults
        state={{
          status: 'ready',
          path,
          candidates: options,
          displayedCandidates: options,
          selectedCandidateKey: 'walking-alternative',
          error: null,
        }}
        venues={venues}
        networkIndex={networkIndex}
        onSelectCandidate={onSelectCandidate}
      />,
    )

    const [firstOptionButtonAfterSelection, selectedAlternative] = screen.getAllByRole('button')
    expect(firstOptionButtonAfterSelection.getAttribute('aria-expanded')).toBe('false')
    expect(selectedAlternative.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('list', { name: 'Journey 2 details' })).toBeTruthy()
    await user.click(selectedAlternative)
    expect(onSelectCandidate).toHaveBeenLastCalledWith('walking-alternative')
    expect(selectedAlternative.getAttribute('aria-expanded')).toBe('true')
  })

  it('recentres on a tap of the open card and collapses from its chevron', async () => {
    const user = userEvent.setup()
    const onFitSelected = vi.fn()
    const options = [scoreJourney(path, 'bus-recommendation')]
    const { container } = render(
      <JourneyResults
        state={{
          status: 'ready',
          path,
          candidates: options,
          displayedCandidates: options,
          selectedCandidateKey: 'bus-recommendation',
          error: null,
        }}
        venues={venues}
        networkIndex={networkIndex}
        onFitSelected={onFitSelected}
      />,
    )
    const [summary] = within(container).getAllByRole('button')
    expect(summary.getAttribute('aria-expanded')).toBe('false')
    expect(within(container).queryByRole('button', { name: 'Collapse journey 1 details' })).toBeNull()

    await user.click(summary)
    expect(onFitSelected).not.toHaveBeenCalled()
    expect(summary.getAttribute('aria-expanded')).toBe('true')

    await user.click(summary)
    expect(onFitSelected).toHaveBeenCalledOnce()
    expect(summary.getAttribute('aria-expanded')).toBe('true')

    await user.click(within(container).getByRole('button', { name: 'Collapse journey 1 details' }))
    expect(summary.getAttribute('aria-expanded')).toBe('false')
    expect(onFitSelected).toHaveBeenCalledOnce()
  })

  it('keeps the first-ranked option aligned with the map Journey when candidate keys break a sequence tie', () => {
    const withRouteId = (routeId: string): Path => ({
      ...path,
      legs: path.legs.map((leg) => leg.mode === 'shuttle' ? { ...leg, routeId } : leg),
    })
    const mapJourney = withRouteId('ZZZ')
    const sequenceFirst = scoreJourney(withRouteId('AAA'), 'z-candidate')
    const mapCandidate = scoreJourney(mapJourney, 'a-candidate')
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{
          status: 'ready',
          path: mapJourney,
          candidates: [sequenceFirst, mapCandidate],
          error: null,
        }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )
    const firstOption = markup.indexOf('<li class="journey-results-item"')
    const secondOption = markup.indexOf('<li class="journey-results-item"', firstOption + 1)
    const firstRankedMarkup = markup.slice(firstOption, secondOption)
    expect(firstRankedMarkup).toContain('id="journey-option-summary-1"')
    expect(firstRankedMarkup).toContain('data-candidate-key="a-candidate"')
    expect(firstRankedMarkup).toContain('aria-current="true"')
    expect(firstRankedMarkup).toContain('aria-expanded="true"')
    expect(firstRankedMarkup).toContain('<span>ZZZ</span>')
    expect(markup.slice(secondOption)).toContain('<span>AAA</span>')
  })

  it('flattens each Journey into one ordered timeline without repeating locations', () => {
    const entries = getJourneyTimelineEntries(path, venues, networkIndex)

    expect(entries.map((entry) => entry.kind)).toEqual([
      'location',
      'walking',
      'location',
      'bus',
      'location',
      'walking',
      'location',
    ])
    expect(entries.filter((entry) => entry.kind === 'location')).toHaveLength(4)
    expect(entries.filter((entry) => entry.kind === 'location').map((entry) => entry.locationKind))
      .toEqual(['venue', 'stop', 'stop', 'venue'])
    expect(entries.find((entry) => entry.kind === 'bus')).toMatchObject({
      routeColor: route.color,
      intermediateStops: [{ id: 'STOP-MID', label: 'MID' }],
    })
  })

  it('names a building endpoint in the timeline and keeps it distinct from a stop', () => {
    const buildings = buildBuildingIndex([{
      id: 'com3',
      name: 'COM3',
      aliases: [],
      elementId: 'way/1',
      location: { x: 103.775, y: 1.295 },
      roomCodePrefixes: [],
      sourceRefs: [],
    }])
    const buildingPath: Path = { ...path, origin: { kind: 'building', id: 'com3' } }

    const [first] = getJourneyTimelineEntries(buildingPath, venues, networkIndex, buildings)

    expect(first).toMatchObject({ kind: 'location', label: 'COM3', locationKind: 'building' })
  })

  it('uses the selected local Personal Waypoint name for its coordinate-only Journey endpoint', () => {
    const coordinate = { longitude: 103.78, latitude: 1.29 }
    const endpoint = {
      kind: 'personal-waypoint' as const,
      id: '00000000-0000-4000-8000-000000000041',
      label: 'Quiet bench',
      coordinate,
    }
    const waypointPath: Path = {
      ...path,
      origin: { kind: 'waypoint-coordinate', coordinate },
      legs: [
        { ...path.legs[0]!, from: { kind: 'waypoint-coordinate', coordinate } },
        ...path.legs.slice(1),
      ],
    }
    const [origin] = getJourneyTimelineEntries(
      waypointPath,
      venues,
      networkIndex,
      null,
      { origin: endpoint, destination: { kind: 'venue', id: 'DESTINATION' } },
    )

    expect(origin).toMatchObject({
      kind: 'location',
      label: 'Quiet bench',
      locationKind: 'waypoint-coordinate',
    })
  })

  it('keeps a venue and bus stop distinct when their journey names match', () => {
    const collidingVenues = {
      ...venues,
      ORIGIN: { ...venues.ORIGIN, roomName: 'COM 3' },
    }
    const collidingNetwork = createValidTransitNetwork()
    collidingNetwork.stops[0] = {
      ...collidingNetwork.stops[0],
      longName: 'COM 3',
      shortName: 'COM 3',
    }
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{ status: 'ready', path, candidates: [scoreJourney(path)], error: null }}
        venues={collidingVenues}
        networkIndex={createTransitIndex(collidingNetwork)}
      />,
    )

    expect(getJourneyTimelineEntries(path, collidingVenues, createTransitIndex(collidingNetwork))
      .flatMap((entry) => entry.kind === 'location' && entry.label === 'COM 3' ? [entry.locationKind] : []))
      .toEqual(['venue', 'stop'])
    expect(markup).toContain('aria-label="COM 3, bus stop"')
  })

  it('summarizes ordered modes, canonical route labels, and total walking duration', () => {
    expect(getJourneyCompactSummary(path, networkIndex)).toEqual({
      walkingDurationLabel: '5 min',
      modeSegments: [
        { kind: 'walking' },
        { kind: 'bus', routeLabel: route.name, routeColor: route.color },
        { kind: 'walking' },
      ],
    })
  })

  it('describes an option by its walking distance or its first bus wait', () => {
    const busLeg = path.legs[1]
    if (!busLeg || busLeg.mode !== 'shuttle') throw new Error('Test journey is missing its bus leg')
    const waiting = { ...path, legs: [path.legs[0], { ...busLeg, waitingSeconds: 360 }, path.legs[2]] }
    const walking: Path = { ...path, legs: [path.legs[0]], totalDistanceMeters: 979 }

    expect(getJourneyOptionDetail(path, getJourneyCompactSummary(path, networkIndex)))
      .toBe('Bus arriving now · Walk 5 min')
    expect(getJourneyOptionDetail(waiting, getJourneyCompactSummary(waiting, networkIndex)))
      .toBe('Wait 6 min · Walk 5 min')
    expect(getJourneyOptionDetail(walking, getJourneyCompactSummary(walking, networkIndex)))
      .toBe('979 m')
  })

  it.each([
    [0, 'Due now'],
    [29, 'Due now'],
    [60, 'Wait 1 min'],
    [119, 'Wait 2 min'],
  ])('uses threshold wording for a %s-second wait', (waitingSeconds, expected) => {
    const markup = renderJourneyWithWaitingSeconds(waitingSeconds)

    expect(markup).toContain(`>${expected} · `)
  })

  it('announces the loading state without an error banner', () => {
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{ status: 'loading', path: null, candidates: [], error: null }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    expect(markup).toContain('Calculating journey…')
    expect(markup).toContain('role="status"')
    expect(markup).not.toContain('recipe-error-banner')
  })

  it('shows a short, terse error banner when the calculation fails', () => {
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{ status: 'failed', path: null, candidates: [], error: 'Unable to plan journey' }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    expect(markup).toContain('role="alert"')
    expect(markup).toContain('recipe-error-banner')
    expect(markup).toContain("Couldn't calculate journey")
    expect(markup).toContain('lucide-triangle-alert')
    expect(markup).not.toContain('Journey calculation is unavailable right now')
  })

  it('uses a short generic label and keeps the server sentence in the tooltip when no reason is known', () => {
    const markup = renderExpandedMarkup(
      <JourneyResults
        state={{
          status: 'no-route',
          path: null,
          candidates: [],
          error: 'No complete estimated Journey is available. Bus options may be excluded when timing data is missing.',
        }}
        venues={venues}
        networkIndex={networkIndex}
      />,
    )

    expect(markup).toContain('role="alert"')
    expect(markup).toContain('recipe-error-banner')
    expect(markup).toContain('>No journey found<')
    expect(markup).not.toContain('>No complete estimated Journey is available')
    expect(markup).toContain('title="No complete estimated Journey is available')
  })

  it.each([
    ['bus-not-started', 'tomorrow at 7:15 AM', 'Bus not running yet', 'Starts tomorrow at 7:15 AM'],
    ['bus-ended', 'tomorrow at 7:15 AM', 'Bus service ended', 'Resumes tomorrow at 7:15 AM'],
    ['bus-ended', null, 'Bus service ended', null],
    ['service-hours-unavailable', null, 'Bus hours unavailable', null],
  ] as const)(
    'maps the %s reason to a short label and detail',
    (noPathReason, nextStartLabel, label, detail) => {
      const markup = renderExpandedMarkup(
        <JourneyResults
          state={{
            status: 'no-route',
            path: null,
            candidates: [],
            error: 'bus service is outside service hours',
            noPathReason,
            nextStartLabel,
          }}
          venues={venues}
          networkIndex={networkIndex}
        />,
      )

      expect(markup).toContain(`>${label}<`)
      if (detail) expect(markup).toContain(`>${detail}<`)
      // The raw server sentence stays in the tooltip, never as visible copy.
      expect(markup).not.toContain('>bus service is outside service hours<')
      expect(markup).toContain('title="bus service is outside service hours"')
    },
  )
})
