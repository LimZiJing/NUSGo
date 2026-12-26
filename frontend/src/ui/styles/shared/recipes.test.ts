import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const recipes = readFileSync(resolve(stylesDirectory, 'recipes.css'), 'utf8')

describe('shared surface recipes', () => {
  it('leaves card outer padding to each feature so compact cards keep their row padding', () => {
    const card = recipes.match(/\.recipe-card\s*{([^}]*)}/s)?.[1] ?? ''

    expect(card).toMatch(/border:\s*1px solid var\(--border-card\);/)
    expect(card).toMatch(/border-radius:\s*var\(--radius-card\);/)
    expect(card).toMatch(/background:\s*var\(--surface-card\);/)
    expect(card).not.toMatch(/padding\s*:/)
  })

  it('shares one detail body with equal pill actions', () => {
    const body = recipes.match(/\.recipe-detail-body\s*{([^}]*)}/s)?.[1] ?? ''
    const actions = recipes.match(/\.recipe-detail-actions\s*{([^}]*)}/s)?.[1] ?? ''

    expect(body).toMatch(/display:\s*grid;/)
    expect(body).toMatch(/gap:\s*var\(--space-3\);/)
    expect(actions).toMatch(/display:\s*grid;/)
    expect(actions).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/)
    expect(actions).toMatch(/gap:\s*var\(--space-2\);/)
    expect(recipes).toMatch(/\.recipe-detail-actions > \.button,\s*\n\.recipe-detail-actions > \.recipe-detail-action\s*{[^}]*min-width:\s*0;/s)
    expect(recipes).toMatch(/\.recipe-detail-actions \.recipe-detail-action-slot\s*{[^}]*min-width:\s*0;/s)
    expect(recipes).toMatch(/\.recipe-detail-actions > :only-child\s*{[^}]*grid-column:\s*1 \/ -1;/s)
    expect(recipes).toMatch(/\.recipe-detail-actions \.button,\s*\n\.recipe-detail-actions \.recipe-detail-action\s*{[^}]*border-radius:\s*var\(--radius-pill\);/s)
    expect(recipes).toMatch(/\.recipe-detail-actions \.button\[data-variant='primary'\]\s*{[^}]*color:\s*var\(--detail-primary-fg\);[^}]*background:\s*var\(--detail-primary-bg\);/s)
    expect(recipes).toMatch(/\.recipe-detail-actions \.navigate-button svg\s*{[^}]*fill:\s*currentColor;/s)
    expect(recipes).toMatch(/\.recipe-detail-actions \.button\[data-variant='secondary'\],[\s\S]*?\.recipe-detail-actions \.venue-building-picker \.select-trigger\s*{[^}]*border-color:\s*var\(--detail-secondary-border\);[^}]*color:\s*var\(--detail-secondary-fg\);[^}]*background:\s*var\(--detail-secondary-bg\);/s)
    expect(recipes).toMatch(/\.recipe-detail-actions \.button\[data-variant='primary'\]:not\(:disabled\)[^{]*:hover\s*{[^}]*background-color:\s*var\(--detail-primary-hover\);/s)
  })
})
