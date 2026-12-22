import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'explore-content.css'), 'utf8')

describe('Explore search styles', () => {
  it('keeps placeholder text clear of the search icon at every viewport size', () => {
    expect(styles).toMatch(/\.explore-content-search-row input\s*{[^}]*padding:\s*8px 46px 8px 40px;/s)
    expect(styles).toMatch(/\.explore-content-search-row input\s*{[^}]*padding:\s*10px 54px 10px 40px;/s)
  })

  it('keeps venue results and venue detail cards at their previous compact padding', () => {
    expect(styles).toMatch(/\.explore-content \.explore-content-result\s*{[^}]*min-height:\s*3\.5rem;[^}]*padding:\s*10px 12px;/s)
    expect(styles).not.toMatch(/\.explore-content \.explore-content-result\s*{[^}]*(?:border-radius|background):/s)
    expect(styles).toMatch(/\.venue-building-parts\.recipe-card\s*{[^}]*padding:\s*var\(--space-2\);/s)
    expect(styles).toMatch(/\.explore-content-detail \.nearby-stop-row\s*{[^}]*padding:\s*var\(--space-2\);/s)
  })

  it('lets the shared venue results area fill and scroll its available height', () => {
    expect(styles).toMatch(/\.explore-content \.explore-content-results\s*{[^}]*min-height:\s*0;[^}]*max-height:\s*none;/s)
    expect(styles).toMatch(/\.explore-content \.explore-content-results\s*{[^}]*max-height:\s*28dvh;/s)
  })

  it('keeps venue detail actions compact, accent-tonal and on the shared heading scale', () => {
    expect(styles).not.toMatch(/\.venue-detail-actions \.navigate-button/)
    expect(styles).not.toMatch(/\.explore-content-detail \.venue-detail-action\s*{[^}]*flex:\s*1 1 0;/s)
    expect(styles).toMatch(/\.venue-detail-actions\s*{[^}]*flex-wrap:\s*wrap;/s)
    expect(styles).not.toMatch(/\.explore-content-detail h3\s*{[^}]*font-size/s)
    expect(styles).not.toMatch(/\.venue-detail-name\s*{[^}]*font:/s)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-action\s*{[^}]*border-radius:\s*var\(--radius-control\);[^}]*color:\s*var\(--accent-hover\);[^}]*background:\s*var\(--accent-soft\);/s)
    expect(styles).toMatch(/\.venue-building-picker \.select-trigger\s*{[^}]*background:\s*var\(--accent-soft\);/s)
  })

  it('merges the mobile venue detail header row and aligns the back box with content', () => {
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-header\s*{[^}]*grid-template-columns:\s*auto minmax\(0, 1fr\);/s)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-header \.venue-detail-identity\s*{[^}]*display:\s*contents;/s)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-header \.back-button\s*{[^}]*margin-inline-start:\s*0;/s)
  })
})
