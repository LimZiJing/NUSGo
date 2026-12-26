// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { formatWaypointDistance } from './format-waypoint-distance'

describe('formatWaypointDistance', () => {
  it('formats metres as one-decimal kilometres', () => {
    expect(formatWaypointDistance(0)).toBe('0.0 km')
    expect(formatWaypointDistance(800)).toBe('0.8 km')
    expect(formatWaypointDistance(1200)).toBe('1.2 km')
    expect(formatWaypointDistance(2450)).toBe('2.5 km')
  })

  it('clamps negative input to zero', () => {
    expect(formatWaypointDistance(-10)).toBe('0.0 km')
  })
})
