import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const styles = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'settings-content.css'), 'utf8')

describe('settings content spacing', () => {
  it('lets the shared panel scroll own the top gap above the search field', () => {
    const navigation = styles.match(/\.settings-navigation\s*{([^}]*)}/s)?.[1] ?? ''
    expect(navigation).toMatch(/padding-block:\s*0 var\(--space-2\);/)
    expect(navigation).not.toMatch(/padding-block:\s*var\(--space-2\);/)
  })

  it('gives the Theme select label the same treatment as the Minute format heading', () => {
    const themeLabel = styles.match(/\.settings-appearance-card \.settings-theme-select \.select-label\s*{([^}]*)}/s)?.[1] ?? ''
    expect(themeLabel).toMatch(/color:\s*var\(--text-heading\);/)
    expect(themeLabel).toMatch(/font:\s*600 var\(--font-size-md\)\/1\.3 var\(--sans\);/)
  })
})
