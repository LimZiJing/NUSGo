const MODALITY_ATTRIBUTE = 'data-input-modality'
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'])

let references = 0
let stopTracking: (() => void) | null = null

function setModality(modality: 'keyboard' | 'pointer'): void {
  document.documentElement.setAttribute(MODALITY_ATTRIBUTE, modality)
}

function beginTracking(): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (MODIFIER_KEYS.has(event.key)) return
    setModality('keyboard')
  }
  const onPointerDown = (): void => setModality('pointer')

  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('touchstart', onPointerDown, { capture: true, passive: true })
  return () => {
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('pointerdown', onPointerDown, true)
    window.removeEventListener('touchstart', onPointerDown, true)
  }
}

/**
 * Tracks whether the last interaction came from the keyboard or a pointer so focus styles that
 * are meant for keyboard users do not appear after touch/pointer focus restoration (for example
 * after a mobile page refresh). Mounted handles share one listener set.
 */
export function retainInputModalityTracking(): () => void {
  references += 1
  if (references === 1) {
    stopTracking = beginTracking()
  }

  let released = false
  return () => {
    if (released) return
    released = true
    references -= 1
    if (references === 0) {
      stopTracking?.()
      stopTracking = null
      document.documentElement.removeAttribute(MODALITY_ATTRIBUTE)
    }
  }
}
