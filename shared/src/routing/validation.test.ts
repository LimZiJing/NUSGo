import { describe, expect, it } from 'vitest'
import { parseApiJourneyPlanningResponse } from './validation'

const waypointEndpoint = {
  kind: 'waypoint-coordinate',
  coordinate: { longitude: 103.78, latitude: 1.29 },
}

function response(origin: unknown) {
  return {
    outcome: 'paths',
    searchStatus: 'complete',
    candidates: [{
      candidateKey: 'walking-waypoint',
      adjustedDurationSeconds: 60,
      score: 1,
      path: {
        origin,
        destination: { kind: 'stop', id: 'STOP-A' },
        legs: [{
          mode: 'walking',
          from: origin,
          to: { kind: 'stop', id: 'STOP-A' },
          durationSeconds: 60,
          distanceMeters: 50,
          geometry: { type: 'LineString', coordinates: [[103.78, 1.29], [103.77, 1.3]] },
        }],
        totalDurationSeconds: 60,
        totalDistanceMeters: 50,
        estimateStatus: 'estimated',
        planningQuality: 'exact',
      },
    }],
  }
}

describe('Journey response waypoint endpoints', () => {
  it('accepts coordinate-only waypoint endpoints in a Path', () => {
    expect(parseApiJourneyPlanningResponse(response(waypointEndpoint))).toEqual(response(waypointEndpoint))
  })

  it('rejects private waypoint identity fields in coordinate endpoints', () => {
    const privateEndpoint = {
      ...waypointEndpoint,
      id: 'private-id',
      label: 'Quiet bench',
    }

    expect(parseApiJourneyPlanningResponse(response(privateEndpoint))).toBeNull()
  })

  it('keeps a no-path reason and short next start label for the UI', () => {
    const noPath = {
      outcome: 'no-path',
      message: 'bus service has ended for today. It resumes tomorrow at 7:15 AM.',
      reason: 'bus-ended',
      nextStartLabel: 'tomorrow at 7:15 AM',
    }
    expect(parseApiJourneyPlanningResponse(noPath)).toEqual(noPath)
    expect(parseApiJourneyPlanningResponse({ outcome: 'no-path', reason: 'service-hours-unavailable' }))
      .toEqual({ outcome: 'no-path', reason: 'service-hours-unavailable' })
  })

  it('rejects unknown no-path reasons and empty next start labels', () => {
    expect(parseApiJourneyPlanningResponse({ outcome: 'no-path', reason: 'traffic' })).toBeNull()
    expect(parseApiJourneyPlanningResponse({ outcome: 'no-path', reason: 5 })).toBeNull()
    expect(parseApiJourneyPlanningResponse({ outcome: 'no-path', nextStartLabel: '' })).toBeNull()
    expect(parseApiJourneyPlanningResponse({ outcome: 'no-path', nextStartLabel: 7 })).toBeNull()
  })
})
