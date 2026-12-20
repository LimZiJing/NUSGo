// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SkeletonRows } from './skeleton'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const skeletonStyles = readFileSync(resolve(stylesDirectory, 'styles/shared/skeleton.css'), 'utf8')

afterEach(cleanup)

describe('SkeletonRows', () => {
  it('is decorative and renders the requested number of rows for a variant', () => {
    const { container } = render(<SkeletonRows variant="stop" count={3} />)

    const list = container.querySelector('.ui-skeleton-list')
    expect(list?.getAttribute('aria-hidden')).toBe('true')
    expect(list?.classList.contains('ui-skeleton-list--stop')).toBe(true)
    expect(container.querySelectorAll('.ui-skeleton-row--stop')).toHaveLength(3)
  })

  it('pairs route skeleton rows with a chip-row placeholder', () => {
    const { container } = render(<SkeletonRows variant="route" count={2} />)

    expect(container.querySelectorAll('.ui-skeleton-chip')).toHaveLength(5)
    expect(container.querySelectorAll('.ui-skeleton-route-card .ui-skeleton-row--route')).toHaveLength(2)
  })

  it('uses token colours and removes the pulse under reduced motion', () => {
    expect(skeletonStyles).toMatch(/\.ui-skeleton-bone\s*{[^}]*background:\s*var\(--surface-subtle\);/s)
    expect(skeletonStyles).not.toMatch(/#[0-9a-f]{3,8}/i)
    expect(skeletonStyles).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*{\s*\.ui-skeleton-bone\s*{\s*animation:\s*none;/s,
    )
  })
})
