// @vitest-environment jsdom

import { useRef, useState, type ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExploreContentHarness as ExploreContent } from './components/explore-content-harness.tsx'
import {
  exploreReducer,
  createInitialExploreState,
  type ExploreAction,
  type ExploreState,
} from './state/explore-state.ts'
import { createTransitIndex } from '../../domain/transit'
import { createValidTransitNetwork } from '../../domain/transit/test-fixtures.ts'
import type { TransitNetwork } from '@nusgo/shared/transit/types'
import type { TransitNetworkIndex } from '../../domain/transit'
import type { VenueMap } from '@nusgo/shared/venue/types'
import type { ExplorePanelStatus } from './state/explore-panel-status.ts'

const venues: VenueMap = {
  'COM1-0210': {
    kind: 'room',
    roomName: 'Computing 1, Level 2',
    floor: 2,
    location: { x: 103.77, y: 1.3 },
  },
}

function PanelHarness({
  initialState = createInitialExploreState(),
  network: networkOverride,
  networkIndex: networkIndexOverride,
  mobileSheet = true,
  minimized = false,
  active = true,
  status,
  onDismissMapPopup,
  onNavigateToVenue,
  venueData = venues,
}: {
  initialState?: ExploreState
  network?: TransitNetwork | null
  networkIndex?: TransitNetworkIndex | null
  mobileSheet?: boolean
  minimized?: boolean
  active?: boolean
  status?: ExplorePanelStatus | null
  onDismissMapPopup?: () => boolean
  onNavigateToVenue?: (venueCode: string) => void
  venueData?: VenueMap | null
}) {
  const [state, setState] = useState(initialState)
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const network = networkOverride === undefined ? createValidTransitNetwork() : networkOverride
  const networkIndex = networkIndexOverride === undefined
    ? network ? createTransitIndex(network) : null
    : networkIndexOverride
  const dispatch = (action: ExploreAction): void => {
    setState((current) => exploreReducer(current, action))
  }

  return (
    <section
      aria-labelledby="explore-content-heading"
    >
      <ExploreContent
        state={state}
        venues={venueData}
        transitIndex={networkIndex}
        selectedRouteId={selectedRouteId}
        onRouteSelect={setSelectedRouteId}
        mobileSheet={mobileSheet}
        sheetDetent={minimized ? 'collapsed' : 'partial'}
        active={active}
        status={status}
        onQueryChange={(query) => dispatch({ type: 'set-query', query })}
        onKindChange={(kind) => dispatch({ type: 'set-kind', kind })}
        onVenueSelect={(result) => dispatch({ type: 'select-venue', result })}
        onNavigateToVenue={onNavigateToVenue}
        onOpenBusRoutes={() => dispatch({ type: 'open-bus-routes' })}
        onLeaveMobileRoutes={() => dispatch({ type: 'close-to-root' })}
        onBack={() => dispatch({ type: 'back' })}
        onEscape={() => dispatch({ type: 'escape' })}
        onDismissMapPopup={onDismissMapPopup}
      />
    </section>
  )
}

function StopPopupHarness() {
  const popupActionRef = useRef<HTMLButtonElement>(null)
  const state = { ...createInitialExploreState(), mode: 'bus-routes' as const }
  const transitIndex = createTransitIndex(createValidTransitNetwork())

  return (
    <>
      <button ref={popupActionRef} type="button">Popup action</button>
      <ExploreContent
        state={state}
        venues={venues}
        transitIndex={transitIndex}
        selectedRouteId="A1"
        onRouteSelect={() => undefined}
        onQueryChange={() => undefined}
        onKindChange={() => undefined}
        onVenueSelect={() => undefined}
        onOpenBusRoutes={() => undefined}
        onFocusStop={() => popupActionRef.current?.focus()}
        onLeaveMobileRoutes={() => undefined}
        onBack={() => undefined}
        onEscape={() => undefined}
        onDismissMapPopup={() => true}
      />
    </>
  )
}

function PanelWithOutsideControls({ children }: { children: ReactNode }) {
  return (
    <>
      <button type="button">Map control</button>
      <input aria-label="Explore panel search outside" />
      <button type="button">Other visible control</button>
      {children}
    </>
  )
}

afterEach(cleanup)

/** Explore opens on Bus routes, so venue-search tests start from the view a rider picks. */
const venueSearchState: ExploreState = {
  ...createInitialExploreState(),
  mode: 'venue-search',
}

describe('ExploreContent accessibility workflows', () => {
  it('opens mobile Explore on Bus routes with a labelled segmented selector', () => {
    render(<PanelHarness initialState={createInitialExploreState()} />)

    const exploreControl = screen.getByRole('group', { name: 'Explore mode' })
    expect(exploreControl).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Bus routes' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Bus routes' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Find venue' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('searchbox', { name: 'Find venue' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Explore' })).toBeNull()
  })

  it('opens venue search when the rider chooses Find venue', async () => {
    const user = userEvent.setup()
    render(<PanelHarness initialState={createInitialExploreState()} />)

    await user.click(screen.getByRole('button', { name: 'Find venue' }))

    expect(screen.getByRole('region', { name: 'Find venue' })).toBeTruthy()
    expect(screen.getByRole('searchbox', { name: 'Find venue' })).toBeTruthy()
  })

  it('does not handle Escape while its tab is inactive', async () => {
    const user = userEvent.setup()
    render(<PanelHarness initialState={venueSearchState} active={false} />)

    await user.keyboard('{Escape}')

    expect(screen.getByRole('searchbox', { name: 'Find venue' })).toBeTruthy()
  })

  it('closes a map popup before handling Escape in the current context', async () => {
    const user = userEvent.setup()
    const onDismissMapPopup = vi.fn(() => true)
    render(<PanelHarness
      initialState={venueSearchState}
      onDismissMapPopup={onDismissMapPopup}
    />)

    await user.keyboard('{Escape}')

    expect(onDismissMapPopup).toHaveBeenCalledOnce()
    expect(screen.getByRole('searchbox', { name: 'Find venue' })).toBeTruthy()
  })

  it('does not show successful resource counts in Explore or Bus routes modes', async () => {
    const status: ExplorePanelStatus = {
      kind: 'success',
      message: '42 venues · 33 bus stops · 8 bus routes loaded',
    }
    const { rerender } = render(<PanelHarness status={status} />)

    expect(screen.queryByText('42 venues · 33 bus stops · 8 bus routes loaded')).toBeNull()

    const busRoutesState = {
      ...createInitialExploreState(),
      mode: 'bus-routes' as const,
    }
    rerender(<PanelHarness initialState={busRoutesState} status={status} />)
    expect(screen.queryByText('42 venues · 33 bus stops · 8 bus routes loaded')).toBeNull()

    const detailState = {
      ...createInitialExploreState(),
      mode: 'venue-detail' as const,
      selectedVenue: {
        code: 'COM1-0210',
        venue: venues['COM1-0210'],
      },
    }
    cleanup()
    render(<PanelHarness initialState={detailState} status={status} />)
    expect(screen.queryByText('42 venues · 33 bus stops · 8 bus routes loaded')).toBeNull()
  })

  it('shows loading in every mode and announces failures with a minimized indicator', () => {
    const loading: ExplorePanelStatus = {
      kind: 'loading',
      message: 'Loading map data…',
    }
    render(<PanelHarness status={loading} />)
    const loadingStatus = screen.getByText('Loading map data…')
    expect(loadingStatus).toBeTruthy()
    expect(loadingStatus.classList.contains('visually-hidden')).toBe(true)
    expect(loadingStatus.getAttribute('role')).toBe('status')
    expect(screen.queryByText(/Find venue is unavailable/)).toBeNull()

    const failed: ExplorePanelStatus = {
      kind: 'failure',
      message: 'Unable to load map tiles; Unable to load venue data',
    }
    const detailState = {
      ...createInitialExploreState(),
      mode: 'venue-detail' as const,
      selectedVenue: {
        code: 'COM1-0210',
        venue: venues['COM1-0210'],
      },
    }
    cleanup()
    render(<PanelHarness initialState={detailState} status={failed} />)
    expect(screen.getByText(/Unable to load map tiles/)).toBeTruthy()

    cleanup()
    render(<PanelHarness status={failed} minimized />)
    expect(screen.getByLabelText(/Map data unavailable/)).toBeTruthy()
  })

  it('shows skeleton structure in venue search and bus routes while Explore data loads', () => {
    const loading: ExplorePanelStatus = { kind: 'loading', message: 'Loading map data…' }
    const { container, unmount } = render(
      <PanelHarness initialState={venueSearchState} status={loading} venueData={null} />,
    )

    expect(container.querySelector('.ui-skeleton-list--result')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByText(/Find venue is unavailable/)).toBeNull()
    expect(screen.getByText('Loading map data…').classList.contains('visually-hidden')).toBe(true)
    unmount()

    const busRoutesState = { ...createInitialExploreState(), mode: 'bus-routes' as const }
    const busView = render(
      <PanelHarness
        initialState={busRoutesState}
        status={loading}
        network={null}
        networkIndex={null}
      />,
    )
    expect(busView.container.querySelector('.ui-skeleton-list--route')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('Loading bus routes…').classList.contains('visually-hidden')).toBe(true)
    expect(screen.queryByText('Bus route data is unavailable.')).toBeNull()
  })

  it('announces structured startup failure and keeps its minimized indicator', () => {
    render(<PanelHarness status={{ kind: 'failure', message: 'Unable to start map navigation' }} />)
    expect(screen.getByText('Unable to start map navigation')).toBeTruthy()

    cleanup()
    render(
      <PanelHarness
        status={{ kind: 'failure', message: 'Unable to start map navigation' }}
        minimized
      />,
    )
    expect(screen.getByLabelText(/Map data unavailable/)).toBeTruthy()
  })

  it('preserves visible Explore, map, and other control focus when entering mobile', async () => {
    const { rerender } = render(
      <PanelWithOutsideControls>
        <PanelHarness initialState={venueSearchState} mobileSheet={false} />
      </PanelWithOutsideControls>,
    )
    const mapControl = screen.getByRole('button', { name: 'Map control' })
    const exploreSearch = screen.getByRole('searchbox', { name: 'Find venue' })
    const otherControl = screen.getByRole('button', { name: 'Other visible control' })

    mapControl.focus()
    rerender(
      <PanelWithOutsideControls>
        <PanelHarness initialState={venueSearchState} mobileSheet />
      </PanelWithOutsideControls>,
    )
    await waitFor(() => expect(document.activeElement).toBe(mapControl))

    exploreSearch.focus()
    rerender(
      <PanelWithOutsideControls>
        <PanelHarness initialState={venueSearchState} mobileSheet={false} />
      </PanelWithOutsideControls>,
    )
    rerender(
      <PanelWithOutsideControls>
        <PanelHarness initialState={venueSearchState} mobileSheet />
      </PanelWithOutsideControls>,
    )
    await waitFor(() => expect(document.activeElement).toBe(exploreSearch))

    otherControl.focus()
    rerender(
      <PanelWithOutsideControls>
        <PanelHarness initialState={venueSearchState} mobileSheet={false} />
      </PanelWithOutsideControls>,
    )
    rerender(
      <PanelWithOutsideControls>
        <PanelHarness initialState={venueSearchState} mobileSheet />
      </PanelWithOutsideControls>,
    )
    await waitFor(() => expect(document.activeElement).toBe(otherControl))
  })

  it('uses labelled native structure for venue search', () => {
    render(<PanelHarness initialState={venueSearchState} />)
    const search = screen.getByRole('searchbox', { name: 'Find venue' })

    expect(search).toBeTruthy()

    const panel = screen.getByRole('region', { name: 'Find venue' })
    expect(panel.getAttribute('aria-labelledby')).toBe('explore-content-heading')
    expect(panel.querySelector('.navigation-panel-content')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Find venue opened.')).toBeTruthy()
    expect(screen.getByText('Search for a venue or bus stop')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Bus routes' })).toBeTruthy()
    expect(screen.queryByText('Search by venue code or room name.')).toBeNull()
  })

  it('preserves query history, operates by keyboard, and focuses venue details', async () => {
    const user = userEvent.setup()
    render(<PanelHarness initialState={venueSearchState} />)
    const search = screen.getByRole('searchbox', { name: 'Find venue' })

    await user.type(search, 'COM1')
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clear search' }))
    await user.tab()
    const result = screen.getByRole('button', { name: /COM1-0210/ })
    expect(result.getAttribute('aria-label')).toBe('COM1-0210, room, Computing 1, Level 2')
    expect(result.querySelector('.location-identity-icon--venue[aria-hidden="true"]')).toBeTruthy()
    expect(document.activeElement).toBe(result)

    await user.keyboard('{Enter}')
    const detailHeading = await screen.findByRole('heading', { name: /COM1-0210/ })
    await waitFor(() => expect(document.activeElement).toBe(detailHeading))
    expect(screen.getByText('Venue details opened for Computing 1, Level 2.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Find venue' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Back to venue search' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hide explore panel' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Close map context' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Bus routes' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Find venue' }))
    const restoredSearch = await screen.findByRole('searchbox', { name: 'Find venue' })
    await waitFor(() => expect((restoredSearch as HTMLInputElement).value).toBe('COM1'))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /COM1-0210/ })))
  })

  it('keeps the browsed kind list and result focus after opening a result and going Back', async () => {
    const user = userEvent.setup()
    render(<PanelHarness initialState={venueSearchState} />)

    await user.click(screen.getByRole('button', { name: 'Rooms' }))
    expect(screen.getByRole('group', { name: 'Rooms results' })).toBeTruthy()
    const result = screen.getByRole('button', { name: 'COM1-0210, room, Computing 1, Level 2' })
    await user.click(result)
    expect(await screen.findByRole('heading', { name: /COM1-0210/ })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Find venue' }))
    expect(await screen.findByRole('group', { name: 'Rooms results' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rooms' }).getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'COM1-0210, room, Computing 1, Level 2' }),
    ))
  })

  it('passes the selected venue code to Navigate', async () => {
    const user = userEvent.setup()
    const onNavigateToVenue = vi.fn()
    render(<PanelHarness initialState={venueSearchState} onNavigateToVenue={onNavigateToVenue} />)

    await user.type(screen.getByRole('searchbox', { name: 'Find venue' }), 'COM1-0210')
    await user.click(screen.getByRole('button', { name: /COM1-0210/ }))
    await user.click(screen.getByRole('button', { name: 'Navigate' }))

    expect(onNavigateToVenue).toHaveBeenCalledWith('COM1-0210')
  })

  it('searches Food by name and passes its stable ID to Navigate', async () => {
    const user = userEvent.setup()
    const onNavigateToVenue = vi.fn()
    const foodVenues: VenueMap = {
      'yih-central-square': {
        kind: 'food',
        name: 'YIH (Central Square)',
        foodType: 'canteen',
        location: { x: 103.77477, y: 1.2985 },
      },
    }
    render(
      <PanelHarness
        initialState={venueSearchState}
        onNavigateToVenue={onNavigateToVenue}
        venueData={foodVenues}
      />,
    )

    await user.type(screen.getByRole('searchbox', { name: 'Find venue' }), 'yih')
    await user.click(await screen.findByRole('button', { name: 'YIH (Central Square), Canteen' }))
    expect(await screen.findByRole('heading', { name: 'YIH (Central Square), Canteen' })).toBeTruthy()
    expect(screen.getByText('Venue details opened for YIH (Central Square).')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Navigate' }))

    expect(onNavigateToVenue).toHaveBeenCalledWith('yih-central-square')
  })

  it('preserves query history and restores focus when switching between Explore segments', async () => {
    const user = userEvent.setup()
    render(<PanelHarness initialState={venueSearchState} />)

    await user.type(screen.getByRole('searchbox', { name: 'Find venue' }), 'COM1')
    await user.click(screen.getByRole('button', { name: 'Bus routes' }))
    expect(screen.getByRole('button', { name: 'Bus routes' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('button', { name: 'Hide explore panel' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Close map context' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Explore' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Find venue' }))
    const venueSegment = screen.getByRole('button', { name: 'Find venue' })
    expect(venueSegment.getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(venueSegment))
    expect((screen.getByRole('searchbox', { name: 'Find venue' }) as HTMLInputElement).value)
      .toBe('COM1')
  })

  it('restores the tapped mobile stop row after Escape closes its popup', async () => {
    const user = userEvent.setup()
    render(<StopPopupHarness />)

    const stopRow = screen.getByRole('button', { name: /Stop A, bus stop, code STOP-A/ })
    await user.click(stopRow)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Popup action' }))

    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(stopRow)
    expect(screen.getByRole('button', { name: 'Route A1' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps focus on the Find venue segment after switching away from Bus routes', async () => {
    const user = userEvent.setup()
    render(<PanelHarness initialState={createInitialExploreState()} />)

    await user.click(screen.getByRole('button', { name: 'Find venue' }))
    const venueSegment = screen.getByRole('button', { name: 'Find venue' })
    expect(venueSegment.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('searchbox', { name: 'Find venue' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(venueSegment))
  })

  it('keeps responsive presentation structure semantic without a modal role', () => {
    const { container } = render(<PanelHarness initialState={venueSearchState} />)
    const panel = container.querySelector('.explore-content')

    expect(panel).not.toBeNull()
    expect(panel?.classList.contains('explore-content-venue-search')).toBe(true)
    expect(container.querySelector('[aria-modal="true"]')).toBeNull()
  })
})
