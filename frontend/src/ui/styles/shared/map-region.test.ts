import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const mapStyles = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'map.css'), 'utf8')

describe('map region focus styles', () => {
  it('draws an inset theme focus ring on the focusable map canvas', () => {
    expect(mapStyles).toMatch(
      /\.map \.maplibregl-canvas:focus-visible\s*\{[^}]*outline:\s*var\(--focus-outline\);[^}]*outline-offset:\s*calc\(-1 \* var\(--focus-ring-width\)\);/s,
    )
  })
})
