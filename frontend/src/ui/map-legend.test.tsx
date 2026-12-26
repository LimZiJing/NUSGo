// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MapLegend } from './map-legend'

afterEach(cleanup)

describe('MapLegend', () => {
  it('shows only the always-relevant rows when no route or journey is active', () => {
    render(<MapLegend hasSelectedRoute={false} hasJourney={false} selectedRouteColor="var(--accent)" />)

    const legend = screen.getByRole('complementary', { name: 'Map legend' })
    expect(legend.textContent).toContain('Venues')
    expect(legend.textContent).toContain('Community Waypoints')
    expect(legend.textContent).not.toContain('On selected route')
    expect(legend.textContent).not.toContain('Other bus stop')
    expect(legend.textContent).not.toContain('Origin')
    expect(legend.textContent).not.toContain('Destination')
  })

  it('shows the bus-stop rows only when a route is selected', () => {
    render(<MapLegend hasSelectedRoute hasJourney={false} selectedRouteColor="#123456" />)

    const legend = screen.getByRole('complementary', { name: 'Map legend' })
    expect(legend.textContent).toContain('On selected route')
    expect(legend.textContent).toContain('Other bus stop')
    expect(legend.textContent).not.toContain('Origin')
    expect(legend.textContent).not.toContain('Destination')
    expect(legend.style.getPropertyValue('--bus-stop-selected-color')).toBe('#123456')
  })

  it('shows the trip endpoint rows only when a journey exists', () => {
    render(<MapLegend hasSelectedRoute={false} hasJourney selectedRouteColor="var(--accent)" />)

    const legend = screen.getByRole('complementary', { name: 'Map legend' })
    expect(legend.textContent).toContain('Origin')
    expect(legend.textContent).toContain('Destination')
    expect(legend.textContent).not.toContain('On selected route')
    expect(legend.textContent).not.toContain('Other bus stop')
  })
})
