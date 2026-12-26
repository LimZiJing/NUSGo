import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'explore-content.css'), 'utf8')
const chipStyles = readFileSync(resolve(stylesDirectory, '../../../ui/styles/shared/controls/chip.css'), 'utf8')

describe('Explore search styles', () => {
  it('uses rounded-rectangle corners for venue-kind shortcuts and keeps other chips capsule-shaped', () => {
    const shortcut = styles.match(/\.chip\.explore-content-shortcut\s*{([^}]*)}/s)?.[1] ?? ''

    expect(shortcut).toMatch(/border-radius:\s*var\(--radius-control\);/)
    expect(chipStyles).toMatch(/\.chip\s*{[^}]*border-radius:\s*var\(--radius-pill\);/s)
  })

  it('keeps placeholder text clear of the search icon at every viewport size', () => {
    expect(styles).toMatch(/\.explore-content-search-row input\s*{[^}]*padding:\s*8px 46px 8px 40px;/s)
    expect(styles).toMatch(/\.explore-content-search-row input\s*{[^}]*padding:\s*var\(--space-3\) 54px var\(--space-3\) 40px;/s)
  })

  it('keeps venue results and venue detail cards at their previous compact padding', () => {
    expect(styles).toMatch(/\.explore-content \.explore-content-result\s*{[^}]*min-height:\s*3\.5rem;[^}]*padding:\s*var\(--space-3\);/s)
    expect(styles).not.toMatch(/\.explore-content \.explore-content-result\s*{[^}]*(?:border-radius|background):/s)
    expect(styles).toMatch(/\.venue-building-parts\.recipe-card\s*{[^}]*padding:\s*var\(--space-2\);/s)
    expect(styles).toMatch(/\.explore-content-detail \.nearby-stop-row\s*{[^}]*padding:\s*var\(--space-2\);/s)
  })

  it('lets the shared venue results area fill and scroll its available height', () => {
    expect(styles).toMatch(/\.explore-content \.explore-content-results\s*{[^}]*min-height:\s*0;[^}]*max-height:\s*none;/s)
    expect(styles).toMatch(/\.explore-content \.explore-content-results\s*{[^}]*max-height:\s*28dvh;/s)
  })

  it('styles the detail card, neutral pill actions and the full-width building picker', () => {
    expect(styles).not.toMatch(/\.venue-detail-header\s*{/)
    expect(styles).not.toMatch(/\.venue-detail-name\s*{[^}]*font:/s)
    expect(styles).not.toMatch(/\.explore-content-detail \.venue-detail-action\s*{[^}]*(?:accent-soft|accent-hover|radius-control)/s)
    expect(styles).not.toMatch(/\.venue-detail-actions \.navigate-button\s*{/)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-action\s*{[^}]*border:\s*1px solid var\(--detail-secondary-border\);[^}]*border-radius:\s*var\(--radius-pill\);[^}]*color:\s*var\(--detail-secondary-fg\);[^}]*background:\s*var\(--detail-secondary-bg\);/s)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-action:not\(\[aria-disabled='true'\]\):hover\s*{[^}]*background-color:\s*var\(--detail-secondary-hover\);/s)
    expect(styles).toMatch(/\.recipe-detail-card \.venue-detail-icon\s*{[^}]*stroke-width:\s*2;/s)
    expect(styles).toMatch(/\.venue-detail-actions \.venue-building-picker\s*{[^}]*grid-column:\s*1 \/ -1;[^}]*width:\s*100%;/s)
    expect(styles).toMatch(/\.venue-detail-actions \.navigate-button:has\(\+ \.venue-building-picker\)\s*{[^}]*grid-column:\s*1 \/ -1;/s)
    expect(styles).not.toMatch(/\.venue-building-picker \.select-trigger/)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-action\s*{[^}]*white-space:\s*nowrap;/s)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-nusmods\s*{[^}]*gap:\s*var\(--space-1\);[^}]*padding-inline:\s*var\(--space-1\);/s)
    expect(styles).toMatch(/\.explore-content-detail \.venue-detail-nusmods img\s*{[^}]*flex:\s*0 1 72px;[^}]*width:\s*72px;[^}]*min-width:\s*0;/s)
  })

  it('leaves the merged venue detail header and action row to the shared recipe at every viewport', () => {
    expect(styles).not.toMatch(/\.explore-content-detail \.venue-detail-header/)
    expect(styles).not.toMatch(/\.venue-detail-actions\s*{[^}]*flex-wrap/s)
  })
})
