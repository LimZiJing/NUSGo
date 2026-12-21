import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const styles = readFileSync(new URL('./pwa-notices.css', import.meta.url), 'utf8')
const desktopBlock = styles.slice(styles.indexOf('@media (width > 768px)'))

describe('PWA notice desktop positioning', () => {
  it('spans the visible map area beside the navigation column', () => {
    const rule = desktopBlock.match(/\.pwa-notices\s*\{([^}]*)\}/)?.[1] ?? ''

    expect(rule).toMatch(/left:\s*calc\(var\(--desktop-navigation-width, 0px\) \+ 12px\);/)
    expect(rule).toMatch(/(?:^|[;{\s])right:\s*max\(12px, env\(safe-area-inset-right, 0px\)\);/)
    expect(rule).toMatch(/(?:^|[;{\s])width:\s*auto;/)
    expect(desktopBlock).not.toMatch(/min\(34rem/)
  })
})
