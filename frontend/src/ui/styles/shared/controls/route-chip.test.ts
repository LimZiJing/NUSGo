import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'route-chip.css'), 'utf8')

describe('bus route scrolling styles', () => {
  it('hides the native scrollbar while preserving smooth native scrolling', () => {
    expect(styles).toMatch(/\.route-chip-list\s*{[^}]*scroll-behavior:\s*smooth;/s)
    expect(styles).toMatch(/\.route-chip-list\s*{[^}]*scrollbar-width:\s*none;/s)
    expect(styles).toMatch(/\.route-chip-list::-webkit-scrollbar\s*{[^}]*display:\s*none;/s)
    expect(styles).toMatch(/\.route-chip-list\s*{[^}]*-webkit-overflow-scrolling:\s*touch;/s)
    expect(styles).toMatch(/\.route-chip-list\s*{[^}]*scroll-padding-inline-start:\s*2px;/s)
  })

  it('keeps arrow indicators visually unstyled and fully hidden at an endpoint', () => {
    expect(styles).toMatch(/\.route-scroll-arrow\s*{[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;/s)
    expect(styles).toMatch(/\.route-scroll-arrow\[hidden\]\s*{[^}]*display:\s*none;/s)
  })

  it('centres arrows on the chip row using shared block-inset variables', () => {
    expect(styles).toMatch(/\.route-chip-scroller\s*{[^}]*--route-chip-scroll-block-start:\s*2px;[^}]*--route-chip-scroll-block-end:\s*8px;/s)
    expect(styles).toMatch(/\.route-chip-list\s*{[^}]*padding:\s*var\(--route-chip-scroll-block-start\)\s+2px\s+var\(--route-chip-scroll-block-end\);/s)
    expect(styles).toMatch(/\.route-scroll-arrow\s*{[^}]*top:\s*var\(--route-chip-scroll-block-start\);[^}]*bottom:\s*var\(--route-chip-scroll-block-end\);/s)
    expect(styles).not.toMatch(/\.route-scroll-arrow\s*{[^}]*height:\s*100%/s)
  })

  it('keeps route arrows centered when pressed and with reduced motion', () => {
    expect(styles).toMatch(/\.route-scroll-arrow:active:not\(:disabled\)\s*{[^}]*transform:\s*scale\(0\.98\);/s)
    expect(styles).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*{[^}]*\.route-scroll-arrow:active:not\(:disabled\)\s*{[^}]*transform:\s*none;[^}]*color:\s*var\(--text-primary\);[^}]*opacity:\s*1;/s)
  })

  it('keeps shared route chips filled and vertically centered', () => {
    expect(styles).toMatch(/\.route-chip\s*{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;/s)
    expect(styles).toMatch(/\.route-chip\[data-active='true'\]\s*{[^}]*color:\s*var\(--route-text-color\);[^}]*background:\s*var\(--route-color\);/s)
    expect(styles).toMatch(/\.map \.route-chip\s*{[^}]*cursor:\s*default;/s)
  })

  it('gives compact interactive route chips a 36px hit area while keeping their 24px look', () => {
    expect(styles).toMatch(/\.route-chip:is\(\[data-size='compact'\], \[data-size='sm'\]\)\s*{[^}]*min-height:\s*24px;/s)
    expect(styles).toMatch(/button\.route-chip:is\(\[data-size='compact'\], \[data-size='sm'\]\)::after\s*{[^}]*min-width:\s*var\(--control-height-sm\);[^}]*height:\s*var\(--control-height-sm\);/s)
  })
})
