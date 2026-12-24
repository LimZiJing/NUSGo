import type { Map, StyleImageMetadata, SymbolLayerSpecification } from 'maplibre-gl'

export const STOP_LABEL_SIGN_IMAGE_ID = 'shuttle-stop-label-sign'

const MARGIN = 3
const CORNER_RADIUS = 5
const FIXED_EDGE = MARGIN + CORNER_RADIUS
const STRETCH = 2
const SIZE = FIXED_EDGE * 2 + STRETCH
// MapLibre reads an SDF edge at 75% alpha, with alpha changing by 1/8 per pixel.
const SDF_EDGE = 0.75
const SDF_RANGE = 8

/** Signed distance to the rounded rectangle's edge: negative inside, positive outside. */
function distanceToSignEdge(x: number, y: number): number {
  const centre = SIZE / 2
  const cornerCentre = STRETCH / 2
  const dx = Math.abs(x - centre) - cornerCentre
  const dy = Math.abs(y - centre) - cornerCentre
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
  return outside + Math.min(Math.max(dx, dy), 0) - CORNER_RADIUS
}

/**
 * A rounded sign plate that stretches to fit its text. It is a distance field rather than a
 * picture, so each theme can colour it through `icon-color` without a second image.
 */
export function createStopLabelSignImage(): { width: number; height: number; data: Uint8Array } {
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const alpha = SDF_EDGE - distanceToSignEdge(column + 0.5, row + 0.5) / SDF_RANGE
      data[(row * SIZE + column) * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, alpha)))
    }
  }
  return { width: SIZE, height: SIZE, data }
}

const SIGN_IMAGE_OPTIONS: Partial<StyleImageMetadata> = {
  sdf: true,
  stretchX: [[FIXED_EDGE, FIXED_EDGE + STRETCH]],
  stretchY: [[FIXED_EDGE, FIXED_EDGE + STRETCH]],
  content: [MARGIN, MARGIN, SIZE - MARGIN, SIZE - MARGIN],
}

/** Layout that puts the plate behind a symbol layer's text; merge it into that layer's layout. */
export const STOP_LABEL_SIGN_LAYOUT = {
  'icon-image': STOP_LABEL_SIGN_IMAGE_ID,
  'icon-text-fit': 'both',
  // Top, right, bottom, left, in pixels.
  'icon-text-fit-padding': [1, 5, 1, 5],
  'icon-padding': 0,
} satisfies SymbolLayerSpecification['layout']

/** Adds the plate image when missing and reports whether this call added it. */
export function addStopLabelSignImage(map: Map): boolean {
  if (map.hasImage(STOP_LABEL_SIGN_IMAGE_ID)) return false
  map.addImage(STOP_LABEL_SIGN_IMAGE_ID, createStopLabelSignImage(), SIGN_IMAGE_OPTIONS)
  return true
}

export function removeStopLabelSignImage(map: Map): void {
  if (map.hasImage(STOP_LABEL_SIGN_IMAGE_ID)) map.removeImage(STOP_LABEL_SIGN_IMAGE_ID)
}
