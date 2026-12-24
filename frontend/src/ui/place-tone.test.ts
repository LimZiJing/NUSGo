import { describe, expect, it } from 'vitest'
import { getPlaceKindTone, getPlaceTone } from './place-tone'

describe('place tones', () => {
  it('keeps one category colour stable and ignores case and surrounding spaces', () => {
    expect(getPlaceTone('Study spots')).toBe(getPlaceTone(' study spots '))
    expect(getPlaceTone('Food')).toBe(getPlaceTone('FOOD'))
  })

  it('gives different categories different tones for short names', () => {
    expect(getPlaceTone('a')).not.toBe(getPlaceTone('b'))
  })

  it('gives each search result kind its own tone', () => {
    const tones = ['building', 'room', 'food', 'stop'].map((kind) => getPlaceKindTone(kind as Parameters<typeof getPlaceKindTone>[0]))
    expect(new Set(tones).size).toBe(tones.length)
  })
})
