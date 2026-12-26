import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'sheet.css'), 'utf8')
const lightTheme = readFileSync(resolve(stylesDirectory, '../../styles/shared/themes/light.css'), 'utf8')
const darkTheme = readFileSync(resolve(stylesDirectory, '../../styles/shared/themes/dark.css'), 'utf8')
const exploreStyles = readFileSync(resolve(stylesDirectory, '../../../features/explore/styles/explore-content.css'), 'utf8')
const stopsStyles = readFileSync(resolve(stylesDirectory, '../../../features/stops/styles/stops-content.css'), 'utf8')
const planStyles = readFileSync(resolve(stylesDirectory, '../../../features/plan/styles/plan-content.css'), 'utf8')
const morePanelStyles = readFileSync(resolve(stylesDirectory, '../../styles/shared/more-panel.css'), 'utf8')
const layoutStyles = readFileSync(resolve(stylesDirectory, 'layout.css'), 'utf8')

function readRule(stylesheet: string, selector: string): string {
  const escapedSelector = selector.replaceAll('.', '\\.')
  const match = stylesheet.match(new RegExp(`${escapedSelector}\\s*{([^}]*)}`, 's'))

  if (!match) {
    throw new Error(`Missing CSS rule for ${selector}`)
  }

  return match[1]
}

function readRules(stylesheet: string, selector: string): string[] {
  const escapedSelector = selector.replaceAll('.', '\\.')

  return [...stylesheet.matchAll(new RegExp(`${escapedSelector}\\s*{([^}]*)}`, 'gs'))]
    .map(([, declarations]) => declarations)
}

describe('mobile sheet surfaces', () => {
  it('uses the shared page surface for workflow and settings sheets', () => {
    expect(readRule(styles, '.navigation-panel')).toMatch(/background:\s*var\(--surface\);/)

    for (const [stylesheet, selector] of [
      [exploreStyles, '.navigation-panel.explore-sheet'],
      [stopsStyles, '.navigation-panel.stops-sheet'],
      [planStyles, '.navigation-panel.plan-sheet'],
    ]) {
      const hasBackgroundOverride = readRules(stylesheet, selector)
        .some((declarations) => /background(?:-color)?\s*:/.test(declarations))

      expect(hasBackgroundOverride, selector).toBe(false)
    }

    expect(readRule(morePanelStyles, '.more-panel-surface')).toMatch(/background:\s*var\(--surface\);/)

    const fullSettingsRule = morePanelStyles.match(
      /\.mobile-sheet-popup\.more-panel-surface\[data-page='settings'\]\[data-detent='full'\][^{}]*\{([^}]*)\}/s,
    )

    expect(fullSettingsRule?.[1]).toMatch(/background:\s*var\(--surface\);/)
  })

  it('keeps sticky Plan wrappers blended with the sheet surface', () => {
    for (const selector of ['.plan-trip-pin', '.plan-search-header']) {
      const usesSheetSurface = readRules(planStyles, selector)
        .some((declarations) => /background:\s*var\(--surface\);/.test(declarations))

      expect(usesSheetSurface, selector).toBe(true)
    }
  })

  it('lets the shared back-button optical inset align the mobile More header arrow', () => {
    expect(morePanelStyles).not.toMatch(
      /\.navigation-panel \.more-panel-header \.back-button\s*{[^}]*margin-inline-start:/s,
    )
  })
})

describe('mobile sheet handle focus styles', () => {
  it('removes the UA focus outline and shows a keyboard-only tint without a ring', () => {
    expect(styles).toMatch(
      /\.mobile-sheet-handle:focus,\s*\.mobile-sheet-handle:focus-visible\s*{\s*outline:\s*none;/s,
    )
    expect(styles).toMatch(
      /html\[data-input-modality='keyboard'\]\s+\.mobile-sheet-handle:focus-visible\s*{\s*background:\s*var\(--surface-control\);/s,
    )
  })

  it('darkens the grabber on keyboard focus only', () => {
    expect(styles).toMatch(
      /html\[data-input-modality='keyboard'\]\s+\.mobile-sheet-handle:focus-visible\s+\.mobile-sheet-grabber\s*{[^}]*background:\s*var\(--text-secondary\);/s,
    )
    expect(styles).not.toMatch(/\.mobile-sheet-handle:(hover|active)[^{]*{[^}]*background/s)
  })

  it('extends the 24px visual handle to a 36px hit area without moving the grabber', () => {
    expect(layoutStyles).toMatch(/--mobile-sheet-handle-row-height:\s*24px;/)
    expect(styles).toMatch(
      /\.mobile-sheet-handle::before\s*{\s*position:\s*absolute;\s*inset:\s*-6px 0;\s*content:\s*'';/s,
    )
    expect(styles).toMatch(
      /\.navigation-panel\.mobile-sheet-popup\[data-detent='partial'\],\s*\.navigation-panel\.mobile-sheet-popup\[data-detent='collapsed'\]\s*{\s*overflow:\s*visible;\s*}/s,
    )
  })

  it('uses theme tokens that exist in both light and dark themes', () => {
    for (const token of ['--surface-control', '--text-secondary']) {
      expect(lightTheme).toMatch(new RegExp(`^\\s*${token}\\s*:`, 'm'))
      expect(darkTheme).toMatch(new RegExp(`^\\s*${token}\\s*:`, 'm'))
    }
  })

  it('applies one shared top gap to workflow sheet content and keeps feature styles from adding another', () => {
    expect(layoutStyles).toMatch(/--mobile-sheet-content-top-gap:\s*var\(--space-2\);/)
    expect(styles).toMatch(
      /\.mobile-sheet-content > \.plan-content,\s*\.mobile-sheet-content > \.explore-content,\s*\.mobile-sheet-content > \.stops-content\s*{[^}]*padding-top:\s*var\(--mobile-sheet-content-top-gap\);/s,
    )
    for (const [name, featureStyles] of [
      ['Explore', exploreStyles],
      ['Stops', stopsStyles],
      ['Plan', planStyles],
    ] as const) {
      expect(featureStyles, name).not.toMatch(/\.(?:explore-mode-selector|stops-list-selector|plan-content)\b[^{]*\{[^}]*margin-top/s)
    }
  })
})

describe('mobile sheet edges', () => {
  it('draws the Stops sheet edge without a layout border so grabbers align', () => {
    const rule = readRule(stopsStyles, '.navigation-panel.stops-sheet')
    expect(rule).not.toMatch(/(^|[;\s])border(?:\s*:|-(?:top|right|bottom|left|width|style|color)\s*:)/)
    expect(rule).toMatch(/box-shadow:\s*var\(--shadow-sheet\),\s*inset 0 0 0 1px var\(--border-subtle\);/)
  })
})

describe('mobile sheet at the full detent', () => {
  it('lets the full sheet cover the viewport while lower detents stay clipped above the tab bar', () => {
    expect(styles).toMatch(/\.mobile-sheet-viewport\s*{[^}]*clip-path:\s*inset\(0 0 var\(--mobile-tab-bar-height\) 0\);/s)
    expect(styles).toMatch(
      /\.map-shell\[data-mobile-sheet-detent='full'\]\s+\.mobile-sheet-viewport\[data-active='true'\]\s*{[^}]*clip-path:\s*inset\(0\);/s,
    )
  })

  it('fades the tab bar out while a sheet is full and keeps it visible at partial', () => {
    expect(layoutStyles).toMatch(
      /\.main-navigation\s*{[^}]*transition:\s*opacity var\(--motion-duration-fast\) var\(--motion-ease-standard\),\s*visibility 0s linear 0s;/s,
    )
    expect(layoutStyles).toMatch(
      /\.map-shell\[data-mobile-sheet-detent='full'\]\s+\.main-navigation\s*{[^}]*opacity:\s*0;[^}]*visibility:\s*hidden;[^}]*pointer-events:\s*none;/s,
    )
  })

  it('gives the full detent its own bottom padding instead of the tab bar inset', () => {
    const fullPopup = styles.match(/\.navigation-panel\.mobile-sheet-popup\[data-detent='full'\]\s*{([^}]*)}/s)

    expect(fullPopup?.[1]).toMatch(/padding-bottom:\s*max\(12px,\s*calc\(12px \+ env\(safe-area-inset-bottom,\s*0px\)\)\);/)
    expect(fullPopup?.[1]).toMatch(/padding-top:\s*max\(8px,\s*env\(safe-area-inset-top,\s*0px\)\);/)
  })
})

describe('mobile sheet movement', () => {
  it('transitions the popup transform without animating content padding', () => {
    const popup = styles.match(/\.navigation-panel\.mobile-sheet-popup\s*{([^}]*)}/s)?.[1] ?? ''

    expect(popup).toMatch(/transition:\s*transform\s+var\(--motion-duration-panel\)\s+var\(--motion-ease-standard\);/)
    expect(popup).not.toMatch(/padding-bottom\s+var\(--motion-duration-panel\)/)
    const padding = popup.match(/padding:\s*([^;]*);/s)?.[1] ?? ''
    expect(padding).toContain('--drawer-snap-point-offset')
    expect(padding).not.toContain('--drawer-swipe-movement-y')
    expect(popup).toMatch(/transform:\s*translateY\([^;]*var\(--drawer-swipe-movement-y, 0px\)/s)
  })
})

describe('Stops sheet release snap', () => {
  it('animates the sheet position without animating its scroll viewport padding', () => {
    const stopsPopup = styles.match(/\.mobile-sheet-popup\.stops-sheet\s*{([^}]*)}/s)?.[1] ?? ''

    expect(stopsPopup).toMatch(/transition:\s*transform\s+var\(--motion-duration-panel\)\s+var\(--motion-ease-standard\);/)
    expect(stopsPopup).not.toMatch(/padding-bottom/)
  })
})

describe('collapsed sheet summary', () => {
  it('truncates a long summary on one line instead of wrapping', () => {
    const summary = styles.match(/\.mobile-sheet-summary\s*{([^}]*)}/s)?.[1] ?? ''
    const detail = styles.match(/\.mobile-sheet-summary-detail\s*{([^}]*)}/s)?.[1] ?? ''

    expect(summary).toMatch(/white-space:\s*nowrap/)
    expect(detail).toMatch(/text-overflow:\s*ellipsis/)
    expect(detail).toMatch(/overflow:\s*hidden/)
  })

  it('shows only the grab pill when any More submenu is fully collapsed', () => {
    const handle = morePanelStyles.match(
      /\.mobile-sheet-popup\.more-panel-surface\[data-page\]\[data-detent\]\s+\.mobile-sheet-handle-row\s*{([^}]*)}/s,
    )?.[1] ?? ''
    const body = morePanelStyles.match(
      /\.mobile-sheet-popup\.more-panel-surface\[data-page\]\[data-detent='collapsed'\]\s+\.more-panel-body\s*{([^}]*)}/s,
    )?.[1] ?? ''

    expect(handle).toMatch(/display:\s*flex;/)
    expect(body).toMatch(/display:\s*none;/)
  })
})
