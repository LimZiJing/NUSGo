// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { createElement, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ArmchairIcon,
  CircleDotIcon,
  CoffeeIcon,
  CupSodaIcon,
  DropletsIcon,
  FavoriteIcon,
  NavigationIcon,
  PrinterIcon,
  ToiletIcon,
  TreePineIcon,
} from '../../ui/icons'
import { createMapSvgIcon, type MapSvgIconName } from './svg-icons'

const icons: readonly {
  readonly name: MapSvgIconName
  readonly reactIcon: ReactElement
  readonly options: { readonly className?: string; readonly size?: number }
}[] = [
  {
    name: 'circle-dot',
    reactIcon: createElement(CircleDotIcon, { className: 'personal-waypoint-marker-glyph', size: 13 }),
    options: { className: 'personal-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'armchair',
    reactIcon: createElement(ArmchairIcon, { className: 'personal-waypoint-marker-glyph', size: 13 }),
    options: { className: 'personal-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'coffee',
    reactIcon: createElement(CoffeeIcon, { className: 'personal-waypoint-marker-glyph', size: 13 }),
    options: { className: 'personal-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'tree-pine',
    reactIcon: createElement(TreePineIcon, { className: 'personal-waypoint-marker-glyph', size: 13 }),
    options: { className: 'personal-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'star',
    reactIcon: createElement(FavoriteIcon, {
      className: 'personal-waypoint-marker-glyph',
      filled: false,
      size: 13,
    }),
    options: { className: 'personal-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'navigation',
    reactIcon: createElement(NavigationIcon),
    options: {},
  },
  {
    name: 'printer',
    reactIcon: createElement(PrinterIcon, { className: 'community-waypoint-marker-glyph', size: 13 }),
    options: { className: 'community-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'droplets',
    reactIcon: createElement(DropletsIcon, { className: 'community-waypoint-marker-glyph', size: 13 }),
    options: { className: 'community-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'toilet',
    reactIcon: createElement(ToiletIcon, { className: 'community-waypoint-marker-glyph', size: 13 }),
    options: { className: 'community-waypoint-marker-glyph', size: 13 },
  },
  {
    name: 'cup-soda',
    reactIcon: createElement(CupSodaIcon, { className: 'community-waypoint-marker-glyph', size: 13 }),
    options: { className: 'community-waypoint-marker-glyph', size: 13 },
  },
]

const STYLING_ATTRIBUTES = new Set([
  'class',
  'style',
  'fill',
  'fill-rule',
  'clip-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
])

function attributesOf(element: Element, ignored?: ReadonlySet<string>): Record<string, string> {
  return Object.fromEntries(Array.from(element.attributes)
    .filter(({ name }) => name !== 'xmlns' && !ignored?.has(name))
    .map(({ name, value }) => [name, value]))
}

function shapeNodes(svg: Element): { tag: string; attributes: Record<string, string> }[] {
  return Array.from(svg.children).map((node) => ({
    tag: node.tagName.toLowerCase(),
    attributes: attributesOf(node, STYLING_ATTRIBUTES),
  }))
}

afterEach(cleanup)

describe('createMapSvgIcon', () => {
  it.each(icons)('matches the $name icon from the shared icon system', ({ name, reactIcon, options }) => {
    const { container } = render(reactIcon)
    const expected = container.querySelector('svg')!
    const actual = createMapSvgIcon(name, options)

    expect(attributesOf(actual), `${name}: svg attributes`).toEqual(attributesOf(expected))
    expect(shapeNodes(actual), `${name}: shape nodes`).toEqual(shapeNodes(expected))
  })
})
