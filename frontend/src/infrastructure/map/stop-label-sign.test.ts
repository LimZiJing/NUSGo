import { describe, expect, it, vi } from 'vitest'
import type { Map } from 'maplibre-gl'
import {
  STOP_LABEL_SIGN_IMAGE_ID,
  addStopLabelSignImage,
  createStopLabelSignImage,
} from './stop-label-sign'

describe('stop label sign', () => {
  it('is solid in the middle and empty at the corners', () => {
    const { width, height, data } = createStopLabelSignImage()
    const alphaAt = (x: number, y: number) => data[(y * width + x) * 4 + 3]
    // MapLibre fills where alpha is above 75%.
    const edge = 0.75 * 255

    expect(alphaAt(width / 2, height / 2)).toBeGreaterThan(edge)
    expect(alphaAt(0, 0)).toBeLessThan(edge)
    expect(alphaAt(width - 1, height - 1)).toBeLessThan(edge)
  })

  it('leaves an image that is already on the map alone', () => {
    const addImage = vi.fn()
    const map = { hasImage: () => true, addImage } as unknown as Map

    expect(addStopLabelSignImage(map)).toBe(false)
    expect(addImage).not.toHaveBeenCalled()
  })

  it('stretches only the middle, so the rounded corners keep their shape', () => {
    const addImage = vi.fn()
    const map = { hasImage: () => false, addImage } as unknown as Map

    expect(addStopLabelSignImage(map)).toBe(true)
    const [id, image, options] = addImage.mock.calls[0]
    expect(id).toBe(STOP_LABEL_SIGN_IMAGE_ID)
    const [[from, to]] = options.stretchX
    expect(from).toBe(image.width - to)
    expect(options.stretchY).toEqual(options.stretchX)
  })
})
