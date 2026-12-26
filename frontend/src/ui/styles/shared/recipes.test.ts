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

  it('shares one detail card with a bare icon header and equal pill actions', () => {
    const card = recipes.match(/\.recipe-detail-card\s*{([^}]*)}/s)?.[1] ?? ''
    const header = recipes.match(/\.recipe-detail-header\s*{([^}]*)}/s)?.[1] ?? ''
    const identity = recipes.match(/\n\.recipe-detail-identity\s*{([^}]*)}/s)?.[1] ?? ''
    const heading = recipes.match(/\.recipe-detail-heading\s*{([^}]*)}/s)?.[1] ?? ''
    const icon = recipes.match(/\.recipe-detail-icon\s*{([^}]*)}/s)?.[1] ?? ''
    const title = recipes.match(/\.recipe-detail-title\s*{([^}]*)}/s)?.[1] ?? ''
    const subname = recipes.match(/\.recipe-detail-subname\s*{([^}]*)}/s)?.[1] ?? ''
    const actions = recipes.match(/\.recipe-detail-actions\s*{([^}]*)}/s)?.[1] ?? ''

    expect(card).toMatch(/display:\s*grid;/)
    expect(card).toMatch(/gap:\s*var\(--space-4\);/)
    expect(card).toMatch(/padding:\s*var\(--space-4\);/)
    expect(card).toMatch(/border-color:\s*var\(--detail-card-border\);/)
    expect(header).toMatch(/grid-template-columns:\s*auto minmax\(0, 1fr\);/)
    expect(header).toMatch(/column-gap:\s*var\(--space-2\);/)
    expect(header).toMatch(/row-gap:\s*var\(--space-1\);/)
    expect(recipes).toMatch(/\.recipe-detail-header \.recipe-detail-identity\s*{[^}]*display:\s*contents;/s)
    expect(recipes).not.toMatch(/\.recipe-detail-header \.back-button\s*{[^}]*margin-inline-start:/s)
    expect(recipes).toMatch(/\.recipe-detail-header \.recipe-detail-heading\s*{[^}]*grid-column:\s*2;\s*grid-row:\s*1;/s)
    expect(recipes).toMatch(/\.recipe-detail-header \.recipe-detail-meta\s*{[^}]*grid-column:\s*2;/s)
    expect(recipes).not.toMatch(/\.recipe-detail-header \.recipe-detail-meta\s*{[^}]*grid-column:\s*1 \/ -1;/s)
    expect(identity).toMatch(/display:\s*grid;/)
    expect(heading).toMatch(/align-items:\s*flex-start;/)
    expect(icon).toMatch(/width:\s*18px;/)
    expect(icon).toMatch(/height:\s*18px;/)
    expect(icon).toMatch(/margin-top:\s*5px;/)
    expect(icon).toMatch(/color:\s*var\(--text-secondary\);/)
    expect(icon).not.toMatch(/(?:^|[;{\s])border\s*:/)
    expect(icon).not.toMatch(/(?:^|[;{\s])background\s*:/)
    expect(recipes).toMatch(/\.recipe-detail-icon svg,\s*\n\.recipe-detail-icon \.location-identity-icon\s*{[^}]*width:\s*18px;[^}]*stroke-width:\s*2;/s)
    expect(title).toMatch(/font:\s*700 var\(--font-size-detail-title\)\/1\.15 var\(--sans\);/)
    expect(subname).toMatch(/font:\s*400 var\(--font-size-md\)\/1\.25 var\(--sans\);/)
    expect(subname).toMatch(/color:\s*var\(--text-muted\);/)
    expect(subname).not.toMatch(/(?:^|[;{\s])border\s*:/)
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
