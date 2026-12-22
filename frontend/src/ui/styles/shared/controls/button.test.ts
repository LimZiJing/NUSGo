import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'button.css'), 'utf8')

describe('icon button styles', () => {
  it('keeps the full touch target inside a crowded flex row', () => {
    expect(styles).toMatch(/\.button\.icon-button\s*{[^}]*flex-shrink:\s*0;[^}]*width:\s*var\(--control-height-sm\);/s)
  })

  it('keeps quiet icon buttons neutral at rest and on hover or press', () => {
    expect(styles).toMatch(/\.button\[data-variant='quiet'\]\s*{[^}]*border-color:\s*transparent;[^}]*color:\s*var\(--text-secondary\);[^}]*background:\s*transparent;/s)
    expect(styles).toMatch(/\.button\[data-variant='quiet'\]:not\(:disabled\):not\(\[aria-pressed='true'\]\):active\s*{[^}]*color:\s*var\(--text-primary\);[^}]*background:\s*var\(--surface-control-hover\);/s)
    expect(styles).toMatch(/@media\s*\(hover:\s*hover\)\s*{[\s\S]*?\.button\[data-variant='quiet'\][^{]*:hover\s*{[^}]*color:\s*var\(--text-primary\);[^}]*background-color:\s*var\(--surface-control-hover\);/s)
  })

  it('pulls a leading back button out by its icon and glyph inset so the arrow stroke lines up with content', () => {
    expect(styles).toMatch(/\.button\.back-button\s*{[^}]*margin-inline-start:\s*calc\(-1 \* \(\(var\(--control-height-sm\) - 20px\) \/ 2 \+ 3\.333px\)\);/s)
    expect(styles).toMatch(/\.button\.back-button svg\s*{[^}]*flex-basis:\s*20px;[^}]*width:\s*20px;[^}]*height:\s*20px;/s)
    expect(styles).toMatch(/\.button\.back-button:focus-visible\s*{[^}]*outline-offset:\s*calc\(-1 \* var\(--focus-ring-width\)\);/s)
  })
})
