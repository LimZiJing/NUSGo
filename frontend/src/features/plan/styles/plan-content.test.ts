import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'plan-content.css'), 'utf8')

describe('mobile Plan panel scrolling styles', () => {
  it('keeps the panel vertically scrollable and fits the trip card in its scrollport', () => {
    expect(styles).toMatch(
      /\.navigation-panel\s+\.plan-content-panel\s*{[^}]*overflow-x:\s*clip;[^}]*overflow-y:\s*auto;[^}]*scrollbar-gutter:\s*auto;/s,
    )
    expect(styles).toMatch(
      /\.plan-trip-card,\s*\.plan-location-search\s*{[^}]*width:\s*calc\(100%\s*-\s*var\(--space-3\)\);[^}]*margin-inline:\s*var\(--space-3\)\s+0;/s,
    )
    expect(styles).toMatch(
      /\.navigation-panel\s+\.plan-content-panel\s+\.journey-results\s*{[^}]*width:\s*calc\(100%\s*-\s*var\(--space-3\)\);[^}]*margin-inline-start:\s*var\(--space-3\);[^}]*box-sizing:\s*border-box;/s,
    )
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
