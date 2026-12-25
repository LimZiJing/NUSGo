import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const sharedDir = dirname(fileURLToPath(import.meta.url))
const srcDir = resolve(sharedDir, '../../..')
const tokens = readFileSync(join(sharedDir, 'tokens.css'), 'utf8')

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return cssFiles(path)
    return name.endsWith('.css') ? [path] : []
  })
}

describe('type scale', () => {
  it('defines the font-size steps with 12px as the smallest', () => {
    const steps = Object.fromEntries(
      [...tokens.matchAll(/--font-size-(xs|sm|md|lg|xl|2xl|3xl):\s*(\d+)px;/g)].map((match) => [match[1], Number(match[2])]),
    )

    expect(steps).toEqual({ xs: 12, sm: 13, md: 14, lg: 16, xl: 18, '2xl': 20, '3xl': 24 })
  })

  it('uses the font-size tokens instead of literal sizes up to 24px', () => {
    const offenders = cssFiles(srcDir)
      .filter((path) => !path.endsWith('tokens.css'))
      .flatMap((path) => readFileSync(path, 'utf8').split(/\r?\n/).flatMap((line, index) => {
        const declaration = line.match(/^\s*(?:font-size|font):(.*)$/)
        const size = declaration?.[1].match(/(?<![\d.\w/-])(\d+(?:\.\d+)?)px/)
        return size && Number(size[1]) <= 24 ? [`${path.slice(srcDir.length + 1)}:${index + 1} ${line.trim()}`] : []
      }))

    expect(offenders).toEqual([])
  })

  it('keeps the font family in one token instead of per-rule stacks', () => {
    const offenders = cssFiles(srcDir)
      .filter((path) => !path.endsWith('tokens.css') && readFileSync(path, 'utf8').includes('system-ui'))
      .map((path) => path.slice(srcDir.length + 1))

    expect(offenders).toEqual([])
  })

  it('uses no font size above 24px', () => {
    const offenders = cssFiles(srcDir)
      .filter((path) => !path.endsWith('tokens.css'))
      .flatMap((path) => readFileSync(path, 'utf8').split(/\r?\n/).flatMap((line, index) => {
        const declaration = line.match(/^\s*(?:font-size|font):(.*)$/)
        const size = declaration?.[1].match(/(?<![\d.\w/-])(\d+(?:\.\d+)?)px/)
        return size && Number(size[1]) > 24 ? [`${path.slice(srcDir.length + 1)}:${index + 1} ${line.trim()}`] : []
      }))

    expect(offenders).toEqual([])
  })

  it('collapses radius tokens to four roles plus the nested inner radius', () => {
    const radii = Object.fromEntries(
      [...tokens.matchAll(/--radius-([a-z-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]),
    )

    expect(radii).toEqual({ panel: '16px', control: '22px', md: '19px', card: '22px', pill: '999px' })
  })

  it('uses only the collapsed radius tokens in stylesheets', () => {
    const offenders = cssFiles(srcDir)
      .filter((path) => !path.endsWith('tokens.css'))
      .flatMap((path) => readFileSync(path, 'utf8').split(/\r?\n/).flatMap((line, index) => {
        const retired = /--radius-(?:sm|status|lg|timeline|control-lg)\b/.test(line)
        const misplacedNested = /--radius-md\b/.test(line) && !path.endsWith('segmented-control.css')
        return retired || misplacedNested ? [`${path.slice(srcDir.length + 1)}:${index + 1} ${line.trim()}`] : []
      }))

    expect(offenders).toEqual([])
  })

  it('uses radius tokens for surface corners instead of literal values', () => {
    const offenders = cssFiles(srcDir)
      .filter((path) => !path.endsWith('tokens.css') && !path.endsWith('map.css'))
      .flatMap((path) => readFileSync(path, 'utf8').split(/\r?\n/).flatMap((line, index) => {
        const value = line.match(/^\s*border-radius\s*:\s*([^;]+);/)?.[1]
        if (!value || !/\d+px/.test(value) || value.includes('%')) return []
        return [`${path.slice(srcDir.length + 1)}:${index + 1} ${line.trim()}`]
      }))

    expect(offenders).toEqual([])
  })

  it('uses spacing tokens instead of literal 10px spacing', () => {
    const spacingProperty = /^\s*(?:padding|margin|gap|row-gap|column-gap|top|right|bottom|left|inset)(?:-[a-z-]+)?\s*:(.*)$/
    const offenders = cssFiles(srcDir)
      .filter((path) => !path.endsWith('tokens.css'))
      .flatMap((path) => readFileSync(path, 'utf8').split(/\r?\n/).flatMap((line, index) => {
        const value = line.match(spacingProperty)?.[1]
        if (!value || value.includes('calc(') || !/(?<![\d.])10px/.test(value)) return []
        return [`${path.slice(srcDir.length + 1)}:${index + 1} ${line.trim()}`]
      }))

    expect(offenders).toEqual([])
  })
})
