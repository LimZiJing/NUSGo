import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const mapStyles = readFileSync(resolve(stylesDirectory, 'map.css'), 'utf8')
const tokens = readFileSync(resolve(stylesDirectory, 'tokens.css'), 'utf8')
const darkTheme = readFileSync(resolve(stylesDirectory, 'themes/dark.css'), 'utf8')

function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return mapStyles.match(new RegExp(`${escaped}\\s*{([^}]*)}`, 's'))?.[1] ?? ''
}

describe('selected-route stop legend marker', () => {
  it('outlines the route-coloured fill with the map halo so it reads against the route line', () => {
    const selected = rule('.bus-stop-legend-marker-selected')

    expect(selected).toMatch(/border-color:\s*var\(--map-stop-halo\);/)
    expect(selected).toMatch(/background:\s*var\(--bus-stop-selected-color, var\(--accent\)\);/)
  })

  it('defines the map halo per basemap tone', () => {
    expect(tokens).toMatch(/--map-stop-halo:\s*#ffffff;/)
    expect(darkTheme).toMatch(/--map-stop-halo:\s*#0b1220;/)
  })

  it('keeps the other stop ring neutral', () => {
    const other = rule('.bus-stop-legend-marker-other')

    expect(other).toMatch(/border-color:\s*var\(--map-marker-neutral\);/)
    expect(other).toMatch(/background:\s*transparent;/)
  })
})
