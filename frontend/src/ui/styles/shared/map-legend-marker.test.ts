import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const mapStyles = readFileSync(resolve(stylesDirectory, 'map.css'), 'utf8')

function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return mapStyles.match(new RegExp(`${escaped}\\s*{([^}]*)}`, 's'))?.[1] ?? ''
}

describe('bus stop legend markers', () => {
  it('rings the selected-route swatch in the route colour, as on the map', () => {
    const selected = rule('.bus-stop-legend-marker-selected')

    expect(selected).toMatch(/border-color:\s*var\(--bus-stop-selected-color, var\(--map-stop-selected\)\);/)
    expect(selected).toMatch(/background:\s*var\(--surface-subtle\);/)
  })

  it('gives the other-stop swatch a neutral ring and a filled centre', () => {
    const other = rule('.bus-stop-legend-marker-other')

    expect(other).toMatch(/border-color:\s*var\(--text-muted\);/)
    expect(other).toMatch(/background:\s*var\(--surface-raised\);/)
  })
})
