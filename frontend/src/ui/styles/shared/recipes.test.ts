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

  it('shares one detail identity scale with a tinted icon tile and bordered subname', () => {
    const identity = recipes.match(/\.recipe-detail-identity\s*{([^}]*)}/s)?.[1] ?? ''
    const heading = recipes.match(/\.recipe-detail-heading\s*{([^}]*)}/s)?.[1] ?? ''
    const icon = recipes.match(/\.recipe-detail-icon\s*{([^}]*)}/s)?.[1] ?? ''
    const title = recipes.match(/\.recipe-detail-title\s*{([^}]*)}/s)?.[1] ?? ''
    const subname = recipes.match(/\.recipe-detail-subname\s*{([^}]*)}/s)?.[1] ?? ''

    expect(identity).toMatch(/display:\s*grid;/)
    expect(identity).not.toMatch(/grid-template-columns/)
    expect(heading).toMatch(/align-items:\s*flex-start;/)
    expect(icon).toMatch(/width:\s*28px;/)
    expect(icon).toMatch(/height:\s*28px;/)
    expect(icon).toMatch(/border:\s*1px solid var\(--border-card\);/)
    expect(icon).toMatch(/background:\s*var\(--accent-soft\);/)
    expect(icon).toMatch(/color:\s*var\(--accent\);/)
    expect(recipes).toMatch(/\.recipe-detail-icon svg,\s*\.recipe-detail-icon \.location-identity-icon\s*{[^}]*width:\s*16px;/s)
    expect(title).toMatch(/font:\s*600 var\(--font-size-2xl\)\/1\.2 var\(--sans\);/)
    expect(subname).toMatch(/border:\s*1px solid var\(--border-card\);/)
    expect(subname).toMatch(/min-height:\s*28px;/)
    expect(subname).toMatch(/font:\s*400 var\(--font-size-lg\)\/1\.25 var\(--sans\);/)
    expect(subname).toMatch(/color:\s*var\(--text-secondary\);/)
  })
})
