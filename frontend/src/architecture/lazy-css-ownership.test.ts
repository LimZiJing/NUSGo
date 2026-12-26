import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const sourceRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceFilePattern = /\.(?:ts|tsx)$/
const staticImportPattern = /\b(?:import|export)\s+(?!\()(?:type\s+)?(?:[\s\S]*?\s+from\s*)?['"]([^'"]+)['"]/g
const sideEffectStylePattern = /^\s*import\s+['"]([^'"]+\.css)['"]/gm

type LazyScreen = {
  readonly name: string
  readonly module: string
  readonly stylesheet: string
}

const lazyScreens: readonly LazyScreen[] = [
  {
    name: 'More menu',
    module: 'features/more/more-menu',
    stylesheet: 'features/more/more-menu.css',
  },
  {
    name: 'Settings',
    module: 'features/settings/settings-content',
    stylesheet: 'features/settings/styles/settings-content.css',
  },
  {
    name: 'Release notes',
    module: 'features/releases/release-notes',
    stylesheet: 'features/releases/release-notes.css',
  },
  {
    name: 'Personal Waypoints',
    module: 'features/waypoints/personal/index',
    stylesheet: 'features/waypoints/personal/personal-waypoints.css',
  },
  {
    name: 'Community submission',
    module: 'features/waypoints/community/submission/form',
    stylesheet: 'features/waypoints/community/submission/form.css',
  },
]

function normalizePath(path: string): string {
  return path.replaceAll('\\', '/')
}

function allSourceFiles(relativeDirectory = ''): string[] {
  const directory = join(sourceRoot, relativeDirectory)
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relativePath = normalizePath(join(relativeDirectory, entry.name))
    if (entry.isDirectory()) return allSourceFiles(relativePath)
    return sourceFilePattern.test(entry.name) ? [relativePath] : []
  })
}

function resolveSourceImport(importerPath: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null
  const unresolvedPath = join(sourceRoot, dirname(importerPath), specifier)
  const candidates = [
    unresolvedPath,
    `${unresolvedPath}.ts`,
    `${unresolvedPath}.tsx`,
    join(unresolvedPath, 'index.ts'),
    join(unresolvedPath, 'index.tsx'),
  ]
  const resolvedPath = candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile())
  return resolvedPath ? normalizePath(relative(sourceRoot, resolvedPath)) : null
}

function staticImports(source: string): string[] {
  return [...source.matchAll(staticImportPattern)].map((match) => match[1])
}

function staticCssImports(source: string): string[] {
  return [...source.matchAll(sideEffectStylePattern)].map((match) => match[1])
}

function staticallyReachableModules(entries: readonly string[]): Set<string> {
  const reachable = new Set<string>()
  const queue = [...entries]

  while (queue.length > 0) {
    const current = queue.pop()!
    if (reachable.has(current)) continue
    reachable.add(current)
    const sourcePath = join(sourceRoot, current)
    if (!existsSync(sourcePath) || !sourceFilePattern.test(current)) continue
    const source = readFileSync(sourcePath, 'utf8')
    for (const specifier of staticImports(source)) {
      const resolved = resolveSourceImport(current, specifier)
      if (resolved && !reachable.has(resolved)) queue.push(resolved)
    }
  }

  return reachable
}

function ownersOfStylesheet(stylesheet: string): string[] {
  return allSourceFiles()
    .filter((file) => !file.endsWith(stylesheet))
    .filter((file) => {
      const source = readFileSync(join(sourceRoot, file), 'utf8')
      return staticImports(source).some((specifier) => (
        specifier.endsWith('.css') && resolveSourceImport(file, specifier) === stylesheet
      )) || staticCssImports(source).some((specifier) => resolveSourceImport(file, specifier) === stylesheet)
    })
}

function modulePathFor(screen: LazyScreen): string {
  return screen.module.endsWith('/index') ? `${screen.module}.ts` : `${screen.module}.tsx`
}

describe('lazy feature stylesheet ownership', () => {
  it('keeps each lazy feature stylesheet imported only by its lazy module', () => {
    for (const screen of lazyScreens) {
      expect(ownersOfStylesheet(screen.stylesheet), screen.name).toEqual([modulePathFor(screen)])
    }
  })

  it('keeps lazy feature modules out of the eager static module graph', () => {
    const reachable = staticallyReachableModules(['main.tsx'])

    for (const screen of lazyScreens) {
      expect(reachable.has(`${screen.module}.tsx`) || reachable.has(`${screen.module}.ts`), screen.name).toBe(false)
      expect(reachable.has(screen.stylesheet), screen.name).toBe(false)
    }
  })

  it('documents every lazy screen as a dynamic import in the loader module', () => {
    const loaderSource = readFileSync(join(sourceRoot, 'app/composition/lazy-more-loaders.ts'), 'utf8')
    const dynamicImports = [...loaderSource.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)]
      .map((match) => resolveSourceImport('app/composition/lazy-more-loaders.ts', match[1]))

    for (const screen of lazyScreens) {
      const modulePath = [`${screen.module}.tsx`, `${screen.module}.ts`]
        .find((candidate) => dynamicImports.includes(candidate))
      expect(modulePath, screen.name).toBeTruthy()
    }
  })
})
