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
})
