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

  it('stretches detail actions into equal-width pill buttons', () => {
    expect(rule(styles, '.stop-actions')).toMatch(/min-width:\s*0;/)
    expect(styles).toMatch(/\.stop-reminder-row \.stop-reminder-action\s*{[^}]*flex:\s*1 1 0;[^}]*width:\s*100%;/s)
    expect(rule(styles, '.stop-selection-name')).not.toMatch(/font-size/)
  })

  it('spaces the status indicator, favourite star and chevron in equal fixed slots', () => {
    const toggle = rule(styles, '.stop-card-toggle')

    expect(toggle).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\) 22px 36px 30px;/)
    expect(toggle).toMatch(/gap:\s*var\(--space-2\);/)
    expect(rule(styles, '.stop-card-live')).toMatch(/justify-self:\s*center;/)
    expect(rule(styles, '.stop-card-header .stop-card-favorite')).toMatch(/right:\s*50px;/)
    const favoriteIcon = rule(styles, '.stops-content .stop-card-favorite svg')
    expect(favoriteIcon).toMatch(/flex:\s*0 0 18px;/)
    expect(favoriteIcon).toMatch(/width:\s*18px;/)
    expect(favoriteIcon).toMatch(/height:\s*18px;/)
  })

  it('sizes the reminder route picker to its content and styles the alert as a full-width banner', () => {
    const popup = rule(styles, '.stop-reminder-options-popup')
    const error = rule(styles, '.stop-reminder-error')
    const recipes = readFileSync(resolve(stylesDirectory, '../../../ui/styles/shared/recipes.css'), 'utf8')
    const banner = rule(recipes, '.recipe-error-banner')

    expect(popup).toMatch(/width:\s*max-content;/)
    expect(popup).not.toMatch(/min-width:\s*160px/)
    expect(popup).toMatch(/max-width:\s*min\(260px, calc\(100vw - 32px\)\);/)
    expect(styles).not.toMatch(/\.stop-reminder-options-label/)
    expect(error).toMatch(/flex:\s*1 1 100%;/)
    expect(banner).toMatch(/background:\s*var\(--status-error-surface\);/)
    expect(banner).toMatch(/border:\s*1px solid color-mix/)
  })

  // The notice sits inside the reminder row, so a direct-child selector never matches it.
  it('gives Navigate the full row above a blocked reminder notice and keeps the notice neutral', () => {
    expect(styles).toMatch(/\.stop-actions:has\(\.stop-reminder--status\) > \.navigate-button\s*{[^}]*grid-column:\s*1 \/ -1;/s)
    expect(styles).toMatch(/\.stop-reminder--status\s*{[^}]*background:\s*var\(--surface-muted\);/s)
  })

  it('makes the Opposite button a full 36px control and keeps the pressed reminder state', () => {
    const opp = rule(styles, '.stops-content .stop-opposite-button')

    expect(opp).toMatch(/min-height:\s*var\(--control-height-sm\);/)
    expect(opp).toMatch(/[^-]height:\s*var\(--control-height-sm\);/)
    expect(opp).toMatch(/border:\s*1px solid var\(--detail-opp-border\);/)
    expect(opp).toMatch(/border-radius:\s*var\(--radius-pill\);/)
    expect(opp).toMatch(/color:\s*var\(--detail-opp-fg\);/)
    expect(opp).toMatch(/background:\s*var\(--detail-opp-bg\);/)
    expect(styles).not.toMatch(/(?:^|[;{\s])border-color:\s*color-mix\(in srgb, var\(--accent\)/s)
    expect(styles).toMatch(/\.stops-content \.stop-reminder-row \.stop-reminder-action\[aria-pressed='true'\],\s*\n\s*\.stops-content \.stop-reminder-row \.stop-reminder-action\[aria-expanded='true'\]\s*{[^}]*background:\s*var\(--accent-selected\);/s)
    expect(rule(styles, '.stop-identity-status')).toMatch(/min-height:\s*28px;/)
    expect(rule(styles, '.stop-identity-status')).not.toMatch(/margin-left:\s*auto;/)
  })

  it('shows the stop code as plain text beside a compact solid LIVE badge', () => {
    const code = rule(styles, '.stops-content .stop-id')
    const live = rule(styles, ".stops-content .stop-identity-status[data-tone='success']")
    const star = rule(styles, '.stop-favorite')
    const starIcon = rule(styles, '.stops-content .stop-detail-card .stop-favorite svg')

    expect(code).toMatch(/display:\s*inline-flex;/)
    expect(code).toMatch(/min-height:\s*28px;/)
    expect(code).not.toMatch(/border-radius|background/)
    expect(code).toMatch(/color:\s*var\(--text-muted\);/)
    expect(code).toMatch(/font:\s*500 var\(--font-size-sm\)\/1\.2 var\(--sans\);/)
    expect(live).toMatch(/min-height:\s*28px;/)
    expect(live).toMatch(/border:\s*0;/)
    expect(live).toMatch(/color:\s*var\(--detail-live-fg\);/)
    expect(live).toMatch(/background:\s*var\(--detail-live-bg\);/)
    expect(star).toMatch(/margin-top:\s*calc\(\(28px - var\(--control-height-sm\)\) \/ 2\);/)
    expect(star).toMatch(/margin-inline-end:\s*calc\(-1 \* \(\(var\(--control-height-sm\) - 22px\) \/ 2 \+ 0\.917px\)\);/)
    expect(starIcon).toMatch(/width:\s*22px;/)
    expect(starIcon).toMatch(/height:\s*22px;/)
    expect(starIcon).toMatch(/stroke-width:\s*2;/)
  })

  it('leaves the merged detail header to the shared recipe at every viewport', () => {
    expect(styles).not.toContain('.stop-detail-header')
    expect(styles).not.toMatch(/\.stops-content \.back-button/)
    expect(mobileBlock).not.toMatch(/stop-detail-header|stop-favorite|stop-identity-meta/)
  })

  it('ticks changed arrival values with fixed timing slots and a reduced-motion swap', () => {
    expect(styles).toMatch(/\.stop-departure-time\s*{[^}]*font-variant-numeric:\s*tabular-nums;/s)
    expect(rule(styles, '.stop-departure-times')).toMatch(/grid-template-columns:\s*52px repeat\(2, 38px\);/)
    expect(rule(styles, '.stop-departure-time-value')).toMatch(/position:\s*relative;/)
    expect(rule(styles, '.stop-departure-time-value')).toMatch(/min-height:\s*var\(--font-size-sm\);/)
    expect(rule(styles, '.stop-departure-time-tick-in'))
      .toMatch(/animation:\s*stop-arrival-tick-in var\(--motion-duration-tick\) var\(--motion-ease-standard\);/)
    expect(rule(styles, '.stop-departure-time-tick-out'))
      .toMatch(/animation:\s*stop-arrival-tick-out var\(--motion-duration-tick\) var\(--motion-ease-standard\) forwards;/)
    expect(styles).toMatch(/@keyframes stop-arrival-tick-in\s*{[\s\S]*translateY\(0\.25em\)[\s\S]*}/)
    expect(styles).toMatch(/@keyframes stop-arrival-tick-out\s*{[\s\S]*translateY\(-0\.25em\)[\s\S]*}/)
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*{\s*\.stop-departure-time-tick-in\s*{\s*animation:\s*none;\s*}\s*\.stop-departure-time-tick-out\s*{\s*display:\s*none;\s*animation:\s*none;/s,
    )
  })
})
