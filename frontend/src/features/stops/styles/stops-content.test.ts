import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { DESKTOP_LAYOUT_MEDIA_QUERY, MOBILE_LAYOUT_MEDIA_QUERY } from '../../../domain/layout-breakpoint'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'stops-content.css'), 'utf8')

const desktopBlock = styles.slice(styles.indexOf('@media ' + DESKTOP_LAYOUT_MEDIA_QUERY))
const mobileBlock = styles.slice(styles.indexOf('@media ' + MOBILE_LAYOUT_MEDIA_QUERY), styles.indexOf('@media ' + DESKTOP_LAYOUT_MEDIA_QUERY))
const rule = (block: string, selector: string) => {
  const match = block.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*{([^}]*)}`, 's'))
  return match?.[1] ?? ''
}

describe('desktop Stops scroll ownership', () => {
  // The wheel scrolled the inner card list instead of the panel whenever the pointer sat
  // over a card, and did nothing over the panel gutter (#252). The desktop pane must have
  // one scroll owner: the navigation panel itself.
  it('lets the desktop panel scroll the stop list instead of clipping it', () => {
    const content = rule(desktopBlock, '.navigation-column .stops-content')
    expect(content).toMatch(/height:\s*auto;/)
    expect(content).toMatch(/min-height:\s*100%;/)
    expect(content).toMatch(/overflow:\s*visible;/)
  })

  it('keeps the card list out of the scroll-container role on desktop', () => {
    const cardList = rule(desktopBlock, '.navigation-column .stops-content .stops-card-list')
    expect(cardList).toMatch(/flex:\s*0 0 auto;/)
    expect(rule(desktopBlock, '.navigation-column .stops-content .navigation-panel-scroll-content'))
      .toMatch(/overflow:\s*visible;/)
    expect(rule(desktopBlock, '.navigation-column .stops-content .navigation-panel-scroll-content'))
      .toMatch(/overscroll-behavior:\s*auto;/)
  })

  // The details pane and the Favourites empty state carry the same shared
  // scroll-container class as the card list. Scoping the rule to the card list alone left
  // a zero-range `overscroll-behavior: contain` box over the stop details that ate the
  // wheel, so the rule must cover every descendant of the desktop pane.
  it('covers the stop details pane and the empty state, not just the card list', () => {
    const shared = rule(desktopBlock, '.navigation-column .stops-content .navigation-panel-scroll-content')
    expect(shared).toMatch(/overflow:\s*visible;/)
    expect(desktopBlock).not.toMatch(/\.navigation-column \.stops-card-list\s*{/)
  })

  it('keeps the Nearby and Favourites switch reachable while the panel scrolls', () => {
    const selector = rule(desktopBlock, '.navigation-column .stops-list-selector-region')
    expect(selector).toMatch(/position:\s*sticky;/)
    // Matches the panel surface so the sticky wrapper never paints a contrasting band.
    expect(selector).toMatch(/background:\s*var\(--surface\);/)
    expect(selector).toMatch(/box-shadow:[^;]*var\(--surface\);/)
  })

  it('leaves the mobile sheet scrolling and its selector outside the scroll area', () => {
    expect(rule(mobileBlock, '.stops-content .navigation-panel-content')).toMatch(/overflow-y:\s*auto;/)
    expect(rule(mobileBlock, ".stops-content .navigation-panel-content[data-content-state='stop-list']"))
      .toMatch(/overflow:\s*hidden;/)
    expect(mobileBlock).not.toMatch(/\.stops-list-selector-region/)
  })
})

describe('stop row styles', () => {
  it('keeps stop rows on their main-branch surface', () => {
    expect(styles).toMatch(/\.button\.stop-card-toggle\s*{[^}]*border:\s*0;[^}]*color:\s*var\(--text-strong\);[^}]*background:\s*transparent;/s)
    expect(styles).not.toContain(".button.stop-card-toggle[aria-expanded='true'] {")
  })

  it('keeps stop timing cards compact with row-owned padding', () => {
    expect(styles).toMatch(/\.stop-card-toggle\s*{[^}]*padding:\s*0 12px;/s)
    expect(styles).not.toMatch(/\.stop-card\s*{[^}]*padding:/s)
    expect(styles).toMatch(/\.stop-card \.stop-departure-list\s*{[^}]*margin:\s*0 var\(--space-2\) var\(--space-1\);/s)
    expect(styles).toMatch(/\.stop-card \.stop-departure-list-empty\s*{[^}]*padding:\s*0 var\(--space-2\) var\(--space-2\);/s)
    expect(styles).toMatch(/\.stop-card \.stop-live-arrival-message\s*{[^}]*padding:\s*0 var\(--space-2\) var\(--space-2\);/s)
    expect(styles).toMatch(/\.stop-departures \.stop-departure-list\s*{[^}]*margin:\s*0 var\(--space-2\);/s)
  })

  it('keeps detail actions compact in one wrapping row instead of stretching them', () => {
    expect(styles).not.toMatch(/\.stop-actions > \.button\s*{[^}]*(?:^|[;{\s])flex:\s*1/s)
    expect(rule(styles, '.stop-actions')).toMatch(/flex-wrap:\s*wrap;/)
    expect(styles).toMatch(/\.stop-reminder-row \.stop-reminder-action \{\s*flex:\s*0 0 auto;/)
    expect(rule(styles, '.stop-selection-name')).not.toMatch(/font-size/)
  })

  it('sizes the reminder route picker to its content and styles the alert as a full-width banner', () => {
    const popup = rule(styles, '.stop-reminder-options-popup')
    const error = rule(styles, '.stop-reminder-error')

    expect(popup).toMatch(/width:\s*max-content;/)
    expect(popup).not.toMatch(/min-width:\s*160px/)
    expect(popup).toMatch(/max-width:\s*min\(260px, calc\(100vw - 32px\)\);/)
    expect(styles).not.toMatch(/\.stop-reminder-options-label/)
    expect(error).toMatch(/flex:\s*1 1 100%;/)
    expect(error).toMatch(/background:\s*var\(--status-error-surface\);/)
    expect(error).toMatch(/border:\s*1px solid color-mix/)
  })

  it('gives Opp and Remind me the shared accent-tonal treatment and 28px metadata', () => {
    expect(styles).toMatch(/\.stops-content \.stop-opposite-button,\s*\.stops-content \.stop-reminder-row \.stop-reminder-action\s*{[^}]*border-color:\s*color-mix\(in srgb, var\(--accent\) 35%, var\(--control-border\)\);[^}]*color:\s*var\(--accent-hover\);[^}]*background:\s*var\(--accent-soft\);/s)
    expect(styles).toMatch(/\.stops-content \.stop-opposite-button svg,\s*\.stops-content \.stop-reminder-row \.stop-reminder-action svg\s*{[^}]*color:\s*var\(--accent-hover\);/s)
    expect(styles).toMatch(/\.stop-reminder-action\[aria-pressed='true'\][^}]*background:\s*var\(--accent-selected\);/s)
    expect(rule(styles, '.stop-identity-status')).toMatch(/min-height:\s*28px;/)
  })

  it('merges the mobile stop header row and aligns the back button box with content', () => {
    expect(styles).toMatch(/\.stops-content \.stop-detail-header\s*{[^}]*grid-template-columns:\s*auto minmax\(0, 1fr\);/s)
    expect(styles).toMatch(/\.stops-content \.stop-detail-header \.stop-identity\s*{[^}]*display:\s*contents;/s)
    expect(styles).toMatch(/\.stops-content \.stop-detail-header \.back-button\s*{[^}]*margin-inline-start:\s*0;/s)
    expect(styles).toMatch(/\.stops-content \.stop-detail-header \.stop-identity-meta\s*{[^}]*grid-column:\s*1 \/ -1;/s)
  })
})
