/** Restrained colour identity for saved places and search results. */

export type PlaceTone = 'blue' | 'green' | 'orange' | 'purple' | 'cyan' | 'yellow'

export type PlaceKind = 'building' | 'room' | 'food' | 'stop' | 'personal-waypoint'

const PLACE_TONES: readonly PlaceTone[] = ['blue', 'green', 'orange', 'purple', 'cyan', 'yellow']

const PLACE_KIND_TONES: Readonly<Record<PlaceKind, PlaceTone>> = {
  building: 'blue',
  room: 'cyan',
  food: 'orange',
  stop: 'green',
  'personal-waypoint': 'blue',
}

/** Same category always gets the same tone, so list rows and chips stay recognisable. */
export function getPlaceTone(key: string): PlaceTone {
  let hash = 0
  for (const character of key.trim().toLocaleLowerCase()) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0
  }
  return PLACE_TONES[hash % PLACE_TONES.length]
}

export function getPlaceKindTone(kind: PlaceKind): PlaceTone {
  return PLACE_KIND_TONES[kind]
}
