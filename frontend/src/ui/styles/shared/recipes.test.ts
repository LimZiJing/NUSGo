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

  it('shares one detail identity scale with the icon pinned to the first title line', () => {
    const identity = recipes.match(/\.recipe-detail-identity\s*{([^}]*)}/s)?.[1] ?? ''
    const title = recipes.match(/\.recipe-detail-title\s*{([^}]*)}/s)?.[1] ?? ''
    const subname = recipes.match(/\.recipe-detail-subname\s*{([^}]*)}/s)?.[1] ?? ''

    expect(identity).toMatch(/grid-template-columns:\s*16px minmax\(0, 1fr\);/)
    expect(recipes).toMatch(/\.recipe-detail-icon\s*{[^}]*margin-top:\s*var\(--space-1\);/s)
    expect(title).toMatch(/font:\s*600 var\(--font-size-2xl\)\/1\.2 var\(--sans\);/)
    expect(subname).toMatch(/font:\s*400 var\(--font-size-md\)\/1\.3 var\(--sans\);/)
    expect(subname).toMatch(/color:\s*var\(--text-secondary\);/)
  })
})
