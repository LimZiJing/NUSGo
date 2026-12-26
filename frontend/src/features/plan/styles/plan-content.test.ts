import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'plan-content.css'), 'utf8')

describe('Plan panel layout styles', () => {
  it('keeps the scroll panel aligned on both sides of the sheet and clears the shared scroll offsets', () => {
    expect(styles).toMatch(
      /\.navigation-panel\s+\.plan-content-panel\s*{[^}]*margin-inline-end:\s*0;[^}]*padding-inline:\s*var\(--space-3\);[^}]*overflow-x:\s*clip;[^}]*overflow-y:\s*auto;[^}]*scrollbar-gutter:\s*auto;/s,
    )
    expect(styles).toMatch(
      /\.navigation-column\s+\.plan-content-panel\s*{[^}]*margin-inline-end:\s*0;[^}]*padding-inline:\s*var\(--space-3\);/s,
    )
    expect(styles).not.toMatch(/width:\s*calc\(100%\s*-\s*var\(--space-3\)\)/)
    expect(styles).not.toMatch(/margin-inline:\s*var\(--space-3\)\s+0/)
    expect(styles).not.toMatch(/margin-inline-end:\s*calc\(-1\s*\*\s*var\(--space-2\)\)/)
  })

  it('styles the saved places block as a header, filter chips and one rounded card', () => {
    expect(styles).toMatch(/\.plan-saved-chips\s*{[^}]*margin-inline-start:\s*auto;[^}]*overflow-x:\s*auto;/s)
    expect(styles).toMatch(/\.plan-saved-card\s*{[^}]*max-height:\s*168px;/s)
    expect(styles).toMatch(/\.plan-saved-card\s*{[^}]*border-radius:\s*var\(--radius-card\);/s)
    expect(styles).toMatch(/\.plan-saved-card\s*{[^}]*overflow-y:\s*auto;/s)
    expect(styles).toMatch(/\.button\.plan-saved-row\s*{[^}]*width:\s*100%;[^}]*border:\s*0;[^}]*border-radius:\s*0;/s)
    expect(styles).toMatch(/\.chip\.plan-saved-chip\s*{[^}]*position:\s*relative;[^}]*min-height:\s*28px;/s)
  })

  it('keeps Plan search filter chips compact with a 36px hit area', () => {
    expect(styles).toMatch(/\.chip\.plan-search-chip\s*{[^}]*position:\s*relative;[^}]*min-height:\s*28px;/s)
    expect(styles).toMatch(/\.chip\.plan-search-chip::after\s*{[^}]*min-width:\s*var\(--control-height-sm\);[^}]*height:\s*var\(--control-height-sm\);/s)
  })

  it('keeps the trip and journey cards at their previous compact padding', () => {
    expect(styles).toMatch(/\.plan-trip-line\s*{[^}]*padding:\s*2px var\(--space-1\) 2px 0;/s)
    expect(styles).toMatch(/\.plan-trip-line-main\s*{[^}]*padding:\s*4px 0 4px var\(--space-3\);/s)
    expect(styles).toMatch(/\.journey-option-summary\s*{[^}]*padding:\s*var\(--space-3\) 12px;/s)
    expect(styles).toMatch(/\.journey-result-details\s*{[^}]*padding:\s*0 12px var\(--space-3\);/s)
    expect(styles).toMatch(/@media \(max-width:\s*480px\)\s*{\s*\.journey-option-summary\s*{[^}]*padding:\s*var\(--space-3\);/s)
    expect(styles).not.toMatch(/\.plan-trip-card\s*{[^}]*padding:/s)
  })
})
