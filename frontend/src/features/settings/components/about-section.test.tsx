// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AboutSection } from './about-section'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

describe('About settings', () => {
  it('groups sources, version, and feedback into compact sections', () => {
    render(
      <AboutSection
        dataVersion="development"
        transitMetadata={{
          source: 'NUSMods routes and stops',
          routeStopOrder: 'Curated stop order',
          routeGeometry: 'Reviewed map geometry',
          verifiedAt: '2026-10-20',
          routeOrderSource: 'NUSMods',
          coordinateSource: 'NUS API',
        }}
        buildingSource={{
          name: 'NUS Digital Twin (City Syntax Lab)',
          url: 'https://www.nus-digital-twin.com/api/v1/buildings',
          fetchedOn: '2026-10-13',
          licenceNote: 'Sourced from OpenStreetMap and Google Maps by City Syntax Lab researchers. Some locations use unverified entrances.',
        }}
      />,
    )

    expect(screen.queryByRole('heading', { name: 'About NUSGo' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Data sources' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'App version' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Help & feedback' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Credits' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'UI inspiration' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'NUS NextBus' }).getAttribute('href'))
      .toBe('https://bus.hewliyang.com/')
    expect(screen.getByRole('link', { name: 'Hew Liyang' }).getAttribute('href'))
      .toBe('https://github.com/hewliyang/nus-nextbus-web')
    expect(screen.getByRole('heading', { name: 'Bus timings' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Live arrivals' })).toBeNull()
    expect(screen.queryByText('NUS buses · NUSGo')).toBeNull()
    expect(screen.getByText('NUSMods routes and stops · Updated 20 Oct 2026')).toBeTruthy()
    expect(screen.getByText('Updated 13 Oct 2026')).toBeTruthy()
    expect(screen.getByText('Data from OpenStreetMap and Google Maps.')).toBeTruthy()
    expect(screen.getByText('Some locations are provisional.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Venue data' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'NUSMods' }).getAttribute('href')).toBe('https://nusmods.com')
    expect(screen.getByRole('link', { name: 'NUS Digital Twin · City Syntax Lab' }).getAttribute('href'))
      .toBe('https://www.nus-digital-twin.com/api/v1/buildings')
    expect(screen.getByRole('link', { name: 'OpenFreeMap' }).getAttribute('href'))
      .toBe('https://openfreemap.org/')
    expect(screen.getByRole('link', { name: 'OpenMapTiles' }).getAttribute('href'))
      .toBe('https://openmaptiles.org/')
    const openStreetMapLinks = screen.getAllByRole('link', { name: 'OpenStreetMap' })
    expect(openStreetMapLinks).toHaveLength(1)
    expect(openStreetMapLinks.every((link) => link.getAttribute('href') === 'https://www.openstreetmap.org/copyright'))
      .toBe(true)
    expect(screen.getByRole('link', { name: 'Public buses · LTA DataMall' }).getAttribute('href'))
      .toBe('https://datamall.lta.gov.sg/content/datamall/en.html')
    expect(screen.getByText('Development')).toBeTruthy()
    const feedbackLink = screen.getByRole('link', { name: 'Send feedback' })
    expect(feedbackLink.getAttribute('href')).toBe('https://forms.gle/CjWuEMKbY9GtQEYX9')
    expect(feedbackLink.getAttribute('target')).toBe('_blank')
    expect(feedbackLink.getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.getByRole('heading', { name: 'Source code' })).toBeTruthy()
    const repositoryLink = screen.getByRole('link', { name: 'NUSGo on GitHub' })
    expect(repositoryLink.getAttribute('href')).toBe('https://github.com/LimZiJing/NUSGo')
    expect(repositoryLink.getAttribute('target')).toBe('_blank')
    expect(repositoryLink.getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.getAllByRole('link').some((link) => link.getAttribute('href')?.includes('/issues/new')))
      .toBe(false)
  })

  it('omits unavailable transit and building source details', () => {
    render(<AboutSection
      dataVersion={'b'.repeat(40)}
      transitMetadata={null}
      buildingSource={null}
    />)

    expect(screen.queryByText('Bus network')).toBeNull()
    expect(screen.queryByText('Building locations')).toBeNull()
    expect(screen.getByText('Production · bbbbbbb')).toBeTruthy()
  })
})
