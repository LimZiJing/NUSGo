// @vitest-environment jsdom

import { createRef, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialExploreState } from '../../features/explore/state/explore-state'
import { createInitialJourneyState } from '../journey-state'
import { createInitialNavigationState } from '../navigation/navigation-state'
import { AppViews } from './app-views'

vi.mock('../../features/explore/explore-content.tsx', () => ({
  ExploreContent: () => {
    throw new Error('explore render failure')
  },
}))

vi.mock('../../features/plan/plan-content.tsx', () => ({
  PlanContent: () => <p>Plan content ok</p>,
}))

vi.mock('../../ui/more-panel-surface', () => ({
  MorePanelSurface: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('AppViews error isolation', () => {
  it('shows a panel fallback for a failing feature while the navigation stays usable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const user = userEvent.setup()
    const onSelectView = vi.fn()
    const noop = vi.fn()

    render(
      <AppViews
        isMobileViewport={false}
        waypointPlacementActive={false}
        sheetPortalContainer={null}
        navigation={{ ...createInitialNavigationState(), activeView: 'explore' }}
        onSelectView={onSelectView}
        morePanel={{
          open: false,
          page: 'menu',
          detent: 'partial',
          statusMessage: null,
          statusRevision: 0,
          title: 'More',
          backButtonLabel: 'Back',
          scrollResetKey: null,
          initialFocusRef: { current: null },
          onClose: noop,
          onDetentChange: noop,
          content: <p>More content</p>,
        }}
        shells={{
          navigationColumnRef: createRef<HTMLElement>(),
          mainNavigationRef: createRef<HTMLElement>(),
          plan: { ref: createRef<HTMLElement>(), onDetentChange: noop },
          explore: { ref: createRef<HTMLElement>(), onDetentChange: noop },
        }}
        views={{
          plan: {
            tripRequest: { origin: null, destination: null },
            path: createInitialJourneyState(),
          } as never,
          explore: {
            state: createInitialExploreState(),
            transitIndex: null,
            selectedRouteId: null,
            onRouteSelect: noop,
            onQueryChange: noop,
            onKindChange: noop,
            focus: {} as never,
          } as never,
          stops: <p>Stops content</p>,
        }}
      />,
    )

    expect(screen.getByRole('alert').textContent).toContain('This panel could not be displayed')

    const navigation = screen.getByRole('navigation', { name: 'Map navigation tabs' })
    expect(navigation).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Stops' }))
    expect(onSelectView).toHaveBeenCalledWith('stops')
  })
})
