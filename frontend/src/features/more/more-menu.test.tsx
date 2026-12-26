// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MoreMenu } from './more-menu'

const stylesDirectory = dirname(fileURLToPath(import.meta.url))
const styles = readFileSync(resolve(stylesDirectory, 'more-menu.css'), 'utf8')

afterEach(cleanup)

describe('MoreMenu', () => {
  it('keeps destination rows compact with token spacing', () => {
    expect(styles).toMatch(/\.more-menu-row\s*{[^}]*min-height:\s*54px;[^}]*padding:\s*var\(--space-2\) var\(--space-3\);/s)
  })

  it('shows the current waypoint count and routes each destination', async () => {
    const user = userEvent.setup()
    const onOpenWaypoints = vi.fn()
    const onSuggestCommunityWaypoint = vi.fn()
    const onOpenSettings = vi.fn()
    const onOpenReleaseNotes = vi.fn()
    render(
      <MoreMenu
        waypointCount={12}
        onOpenWaypoints={onOpenWaypoints}
        onSuggestCommunityWaypoint={onSuggestCommunityWaypoint}
        onOpenSettings={onOpenSettings}
        onOpenReleaseNotes={onOpenReleaseNotes}
      />,
    )

    expect(screen.getByText('12 saved places')).toBeTruthy()
    expect(screen.getByText('Appearance, favourites and waypoints')).toBeTruthy()
    expect(document.querySelectorAll('.more-menu-row-icon.menu-icon-tile')).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: 'My waypoints' }))
    await user.click(screen.getByRole('button', { name: 'Suggest a waypoint' }))
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Release notes' }))
    expect(onOpenWaypoints).toHaveBeenCalledOnce()
    expect(onSuggestCommunityWaypoint).toHaveBeenCalledOnce()
    expect(onOpenSettings).toHaveBeenCalledOnce()
    expect(onOpenReleaseNotes).toHaveBeenCalledOnce()
  })
})
