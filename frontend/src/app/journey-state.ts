import type { JourneyNoPathReason, Path } from '@nusgo/shared/routing/path'
import type { ScoredPathCandidate } from '@nusgo/shared/routing/path'

export type JourneyStatus = 'idle' | 'loading' | 'ready' | 'no-route' | 'failed'

export interface JourneyState {
  readonly status: JourneyStatus
  readonly path: Path | null
  readonly candidates: readonly ScoredPathCandidate[]
  readonly displayedCandidates: readonly ScoredPathCandidate[]
  readonly selectedCandidateKey: string | null
  readonly error: string | null
  /** Why no Journey could be planned, so the Plan panel can show a short label. */
  readonly noPathReason: JourneyNoPathReason | null
  /** Next shuttle service start when outside service hours, e.g. "tomorrow at 7:15 AM". */
  readonly nextStartLabel: string | null
}

export function createInitialJourneyState(): JourneyState {
  return {
    status: 'idle',
    path: null,
    candidates: [],
    displayedCandidates: [],
    selectedCandidateKey: null,
    error: null,
    noPathReason: null,
    nextStartLabel: null,
  }
}

export function createJourneyStateWithStatus(status: JourneyStatus): JourneyState {
  return { ...createInitialJourneyState(), status }
}
