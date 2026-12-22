// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest'
import { retainInputModalityTracking } from './input-modality'

afterEach(() => {
  document.documentElement.removeAttribute('data-input-modality')
})

describe('input modality tracking', () => {
  it('marks keyboard after a key press and pointer after a pointer or touch', () => {
    const release = retainInputModalityTracking()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.documentElement.getAttribute('data-input-modality')).toBe('keyboard')

    window.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(document.documentElement.getAttribute('data-input-modality')).toBe('pointer')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    expect(document.documentElement.getAttribute('data-input-modality')).toBe('keyboard')

    window.dispatchEvent(new Event('touchstart', { bubbles: true }))
    expect(document.documentElement.getAttribute('data-input-modality')).toBe('pointer')

    release()
    expect(document.documentElement.hasAttribute('data-input-modality')).toBe(false)
  })

  it('ignores modifier-only key presses', () => {
    const release = retainInputModalityTracking()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))
    expect(document.documentElement.hasAttribute('data-input-modality')).toBe(false)

    release()
  })

  it('keeps tracking while another consumer still retains it', () => {
    const first = retainInputModalityTracking()
    const second = retainInputModalityTracking()

    first()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.documentElement.getAttribute('data-input-modality')).toBe('keyboard')

    second()
    expect(document.documentElement.hasAttribute('data-input-modality')).toBe(false)
  })
})
