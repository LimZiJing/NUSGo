// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MapNavigationControl } from './map-navigation-control'

afterEach(cleanup)

describe('MapNavigationControl', () => {
  it('renders labelled zoom and reset-north buttons that call their actions', async () => {
    const user = userEvent.setup()
    const onZoomIn = vi.fn()
    const onZoomOut = vi.fn()
    const onResetNorth = vi.fn()
    render(
      <MapNavigationControl
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onResetNorth={onResetNorth}
      />,
    )

    expect(screen.getByRole('group', { name: 'Map navigation' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    await user.click(screen.getByRole('button', { name: 'Zoom out' }))
    await user.click(screen.getByRole('button', { name: 'Reset north' }))

    expect(onZoomIn).toHaveBeenCalledOnce()
    expect(onZoomOut).toHaveBeenCalledOnce()
    expect(onResetNorth).toHaveBeenCalledOnce()
  })
})
