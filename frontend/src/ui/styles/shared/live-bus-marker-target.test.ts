import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const styles = readFileSync(new URL('./map.css', import.meta.url), 'utf8')

describe('live bus marker hit area', () => {
  it('meets the 36px minimum in both dimensions independently of the vehicle artwork', () => {
    const markerRule = styles.match(/\.live-bus-marker\s*\{([^}]*)\}/)?.[1]
    for (const dimension of ['width', 'height']) {
      const pixels = markerRule?.match(new RegExp(`\\b${dimension}:\\s*(\\d+)px`))?.[1]
      expect(Number(pixels), dimension).toBeGreaterThanOrEqual(36)
    }
  })
})

describe('live bus popup width', () => {
  const contentRule = styles.match(/\.map \.map-popup-content\.live-bus-popup-content\s*\{([^}]*)\}/)?.[1] ?? ''
  const nextRule = styles.match(/\.live-bus-popup-next\s*\{([^}]*)\}/)?.[1] ?? ''

  it('shrinks to its content while keeping the 240px cap', () => {
    expect(contentRule).toMatch(/(?:^|[;{\s])width:\s*fit-content;/)
    expect(contentRule).toMatch(/(?:^|[;{\s])max-width:\s*min\(240px, calc\(100vw - 44px\)\);/)
    expect(contentRule).not.toMatch(/(?:^|[;{\s])width:\s*min\(/)
  })

  it('lets the next-stop row stretch through the grid instead of forcing full width', () => {
    expect(nextRule).not.toMatch(/(?:^|[;{\s])width:\s*100%;/)
  })
})
