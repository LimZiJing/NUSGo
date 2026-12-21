import { describe, expect, it } from 'vitest'
import {
  EMPTY_APP_URL_STATE,
  isAppUrlStateCorrection,
  parseAppUrlState,
  readLaunchAppUrlState,
  serializeAppUrlState,
} from './url-state'

describe('parseAppUrlState', () => {
  it('reads view and selection parameters', () => {
    expect(parseAppUrlState('?view=explore&venue=COM1-0210&route=A1&stop=KR-MRT')).toEqual({
      view: 'explore',
      stopId: 'KR-MRT',
      venueId: 'COM1-0210',
      routeId: 'A1',
    })
  })

  it('accepts the more view and decodes encoded ids', () => {
    expect(parseAppUrlState('?view=more&stop=COM3%20Opp')).toEqual({
      view: 'more',
      stopId: 'COM3 Opp',
      venueId: null,
      routeId: null,
    })
  })

  it('ignores unknown views, empty ids, overlong ids and unknown parameters', () => {
    expect(parseAppUrlState('?view=settings&person=Quiet+bench&latitude=1.29')).toEqual(EMPTY_APP_URL_STATE)
    expect(parseAppUrlState('?view=stops&stop=&venue=')).toEqual({
      view: 'stops',
      stopId: null,
      venueId: null,
      routeId: null,
    })
    expect(parseAppUrlState(`?stop=${'a'.repeat(65)}`)).toEqual(EMPTY_APP_URL_STATE)
  })

  it('treats empty and non-query input as no state', () => {
    expect(parseAppUrlState('')).toEqual(EMPTY_APP_URL_STATE)
    expect(parseAppUrlState('view=plan')).toEqual(EMPTY_APP_URL_STATE)
    expect(parseAppUrlState('https://evil.test/?view=plan')).toEqual(EMPTY_APP_URL_STATE)
  })
})

describe('serializeAppUrlState', () => {
  it('round-trips a parsed state', () => {
    const search = '?view=explore&stop=KR-MRT&venue=COM1-0210&route=A1'
    expect(serializeAppUrlState(parseAppUrlState(search))).toBe(search)
  })

  it('encodes values and returns an empty string when nothing is selected', () => {
    expect(serializeAppUrlState({
      view: 'stops',
      stopId: 'COM3 Opp',
      venueId: null,
      routeId: null,
    })).toBe('?view=stops&stop=COM3+Opp')
    expect(serializeAppUrlState(EMPTY_APP_URL_STATE)).toBe('')
  })

  it('never carries personal waypoint, coordinate or search fields', () => {
    const search = serializeAppUrlState({
      view: 'more',
      stopId: null,
      venueId: null,
      routeId: null,
    })
    expect(search).toBe('?view=more')
    expect(search).not.toMatch(/personal|waypoint|lat|lon|query/)
  })
})

describe('isAppUrlStateCorrection', () => {
  it('replaces when only clearing or correcting the same view', () => {
    const selected = parseAppUrlState('?view=stops&stop=STOP-A')
    const cleared = parseAppUrlState('?view=stops')
    expect(isAppUrlStateCorrection(selected, cleared)).toBe(true)
    expect(isAppUrlStateCorrection(
      parseAppUrlState('?view=explore&venue=BOGUS'),
      parseAppUrlState('?view=explore'),
    )).toBe(true)
  })

  it('pushes when the view changes or a selection is added or changed', () => {
    expect(isAppUrlStateCorrection(
      parseAppUrlState('?view=stops'),
      parseAppUrlState('?view=explore'),
    )).toBe(false)
    expect(isAppUrlStateCorrection(
      parseAppUrlState('?view=stops'),
      parseAppUrlState('?view=stops&stop=STOP-A'),
    )).toBe(false)
    expect(isAppUrlStateCorrection(
      parseAppUrlState('?view=stops&stop=STOP-A'),
      parseAppUrlState('?view=stops&stop=STOP-B'),
    )).toBe(false)
  })
})

describe('readLaunchAppUrlState', () => {
  it('leaves push deep links to scheduleLaunchPushClick', () => {
    expect(readLaunchAppUrlState('?stop=STOP-A')).toEqual(EMPTY_APP_URL_STATE)
    expect(readLaunchAppUrlState('?view=stops')).toEqual(EMPTY_APP_URL_STATE)
    expect(readLaunchAppUrlState('?view=stops&stop=STOP-A')).toEqual(EMPTY_APP_URL_STATE)
  })

  it('reads shared view and selection links', () => {
    expect(readLaunchAppUrlState('?view=explore&venue=COM1-0210&route=A1')).toEqual({
      view: 'explore',
      stopId: null,
      venueId: 'COM1-0210',
      routeId: 'A1',
    })
    expect(readLaunchAppUrlState('?view=more')).toEqual({
      view: 'more',
      stopId: null,
      venueId: null,
      routeId: null,
    })
  })
})
