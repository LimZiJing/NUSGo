// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WaypointCoordinate } from '@nusgo/shared/waypoints/waypoint'
import { PersonalWaypointPlacement } from './personal-waypoint-placement'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const coordinate: WaypointCoordinate = { longitude: 103.7844, latitude: 1.2933 }

function renderPlacement(overrides: Partial<Parameters<typeof PersonalWaypointPlacement>[0]> = {}) {
  const props = {
    coordinate,
    onApplyCoordinate: vi.fn(),
    onContinue: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  }
  const view = render(<PersonalWaypointPlacement {...props} />)
  return { props, ...view }
}

describe('PersonalWaypointPlacement', () => {
  it('shows the header actions and Edit control until coordinate entry is opened', async () => {
    const user = userEvent.setup()
    const { props, container } = renderPlacement()

    expect(screen.getByRole('heading', { name: 'Adjust location' })).toBeTruthy()
    expect(container.querySelector('.personal-waypoint-selected-location-coordinate')?.textContent)
      .toBe('1.293300° N · 103.784400° E')
    expect(container.querySelector('.personal-waypoint-coordinate-value--latitude')?.textContent).toBe('1.293300°')
    expect(container.querySelector('.personal-waypoint-coordinate-value--longitude')?.textContent).toBe('103.784400°')
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '', '', '', 'Use map centre',
    ])
    expect(screen.getByRole('button', { name: 'Edit coordinates' }).getAttribute('title')).toBe('Edit coordinates')
    expect(screen.getByRole('button', { name: 'Use map centre' }).getAttribute('title')).toBe('Map is moving')
    expect(screen.getByRole('button', { name: 'Use map centre' }).getAttribute('aria-disabled')).toBe('true')
    expect(screen.queryByText('Tap the map')).toBeNull()
    expect(screen.queryByText('Selected location')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('spinbutton')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Done adjusting location' }))
    expect(props.onContinue).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(props.onCancel).toHaveBeenCalledOnce()
  })

  it('orders the header actions before the coordinate field and source buttons', async () => {
    const user = userEvent.setup()
    renderPlacement({ onUseMapCentre: vi.fn() })

    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Done adjusting location' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit coordinates' }))
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Use map centre' }))
  })

  it('applies a pasted coordinate on Enter and returns focus to Edit', async () => {
    const user = userEvent.setup()
    const { props } = renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    const input = screen.getByRole('textbox', { name: 'Selected location' })
    expect(document.activeElement).toBe(input)
    expect((input as HTMLInputElement).value).toBe('1.293300, 103.784400')

    await user.clear(input)
    await user.click(input)
    await user.paste('1.2966, 103.7764')
    await user.keyboard('{Enter}')

    expect(props.onApplyCoordinate).toHaveBeenCalledWith({ latitude: 1.2966, longitude: 103.7764 })
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit coordinates' }))
  })

  it('does not automatically focus the coordinate input on mobile, but allows a tap', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
      matches: true,
      media,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })))
    renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    const input = screen.getByRole('textbox', { name: 'Selected location' })
    expect(document.activeElement).not.toBe(input)

    await user.click(input)
    expect(document.activeElement).toBe(input)
  })

  it('shows current-location placement only when requested and explains when unavailable', async () => {
    const onUseCurrentLocation = vi.fn()
    const { rerender } = renderPlacement({ showCurrentLocationAction: true })
    const unavailableButton = screen.getByRole('button', { name: 'Use current location' })
    expect(unavailableButton.getAttribute('aria-disabled')).toBe('true')
    expect(unavailableButton.getAttribute('aria-describedby')).toBeTruthy()

    rerender(<PersonalWaypointPlacement
      coordinate={coordinate}
      showCurrentLocationAction
      onUseCurrentLocation={onUseCurrentLocation}
      onApplyCoordinate={vi.fn()}
      onContinue={vi.fn()}
      onCancel={vi.fn()}
    />)
    const availableButton = screen.getByRole('button', { name: 'Use current location' })
    expect(availableButton.getAttribute('aria-disabled')).toBeNull()

    const user = userEvent.setup()
    await user.click(availableButton)
    expect(onUseCurrentLocation).toHaveBeenCalledOnce()
  })

  it('shows the parser message for invalid input and keeps the previous coordinate', async () => {
    const user = userEvent.setup()
    const { props } = renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    const input = screen.getByRole('textbox', { name: 'Selected location' })
    await user.clear(input)
    await user.type(input, '103.7764, 1.2966{Enter}')

    expect(screen.getByRole('alert').textContent).toContain('Latitude must be between')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(props.onApplyCoordinate).not.toHaveBeenCalled()
    expect(screen.getByRole('textbox')).toBe(input)

    await user.type(input, 'x')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('cancels with Escape without applying or leaking the key', async () => {
    const user = userEvent.setup()
    const onWindowKeyDown = vi.fn()
    window.addEventListener('keydown', onWindowKeyDown)
    const { props } = renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    await user.type(screen.getByRole('textbox'), '{Escape}')
    window.removeEventListener('keydown', onWindowKeyDown)

    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByRole('region', { name: 'Adjust waypoint location' }).textContent)
      .toContain('1.293300° N · 103.784400° E')
    expect(props.onApplyCoordinate).not.toHaveBeenCalled()
    expect(onWindowKeyDown).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit coordinates' }))
  })

  it('closes entry from the Close button', async () => {
    const user = userEvent.setup()
    renderPlacement()
    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    await user.click(screen.getByRole('button', { name: 'Close coordinate entry' }))
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('applies a valid typed value when Done is pressed with an edit open', async () => {
    const user = userEvent.setup()
    const { props } = renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, '1.30 103.78')
    await user.click(screen.getByRole('button', { name: 'Done adjusting location' }))

    expect(props.onApplyCoordinate).toHaveBeenCalledWith({ latitude: 1.3, longitude: 103.78 })
    expect(props.onContinue).toHaveBeenCalledOnce()
  })

  it('stays on the screen with the error when Done is pressed with an invalid edit', async () => {
    const user = userEvent.setup()
    const { props } = renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, 'nonsense')
    await user.click(screen.getByRole('button', { name: 'Done adjusting location' }))

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(props.onApplyCoordinate).not.toHaveBeenCalled()
    expect(props.onContinue).not.toHaveBeenCalled()
  })

  it('continues without applying when Done is pressed with an untouched edit', async () => {
    const user = userEvent.setup()
    const { props } = renderPlacement()

    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    await user.click(screen.getByRole('button', { name: 'Done adjusting location' }))

    expect(props.onApplyCoordinate).not.toHaveBeenCalled()
    expect(props.onContinue).toHaveBeenCalledOnce()
  })

  it('follows the pin while the edit is untouched', async () => {
    const user = userEvent.setup()
    const { rerender, props } = renderPlacement()
    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))

    rerender(<PersonalWaypointPlacement {...props} coordinate={{ latitude: 1.31, longitude: 103.79 }} />)

    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('1.310000, 103.790000')
  })

  it('warns, without blocking, about a point outside Singapore and clears it when the pin moves', async () => {
    const user = userEvent.setup()
    const { rerender, props } = renderPlacement()
    await user.click(screen.getByRole('button', { name: 'Edit coordinates' }))
    const input = screen.getByRole('textbox')
    await user.clear(input)
    await user.type(input, '51.5072, -0.1276{Enter}')

    expect(props.onApplyCoordinate).toHaveBeenCalledWith({ latitude: 51.5072, longitude: -0.1276 })
    rerender(<PersonalWaypointPlacement {...props} coordinate={{ latitude: 51.5072, longitude: -0.1276 }} />)
    expect(screen.getByText(/outside Singapore/, { selector: '.personal-waypoint-coordinate-note' })).toBeTruthy()

    rerender(<PersonalWaypointPlacement {...props} coordinate={coordinate} />)
    expect(screen.queryByText(/outside Singapore/, { selector: '.personal-waypoint-coordinate-note' })).toBeNull()
  })
})
