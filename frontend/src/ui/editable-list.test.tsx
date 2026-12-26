// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditableList, type EditableListItem } from './editable-list'

const items: EditableListItem[] = [
  { id: 'a', title: 'Alpha', leading: <span>a</span>, reorderLabel: 'Reorder Alpha', removeLabel: 'Remove Alpha' },
  { id: 'b', title: 'Beta', leading: <span>b</span>, reorderLabel: 'Reorder Beta', removeLabel: 'Remove Beta' },
  { id: 'c', title: 'Gamma', leading: <span>c</span>, reorderLabel: 'Reorder Gamma', removeLabel: 'Remove Gamma' },
]

function StatefulEditableList({ onAnnounce }: { readonly onAnnounce?: (message: string) => void }) {
  const [listItems, setListItems] = useState(items)
  return (
    <EditableList
      items={listItems}
      ariaLabel="Test list"
      editing
      onReorder={(itemId, targetIndex) => {
        setListItems((current) => {
          const from = current.findIndex((item) => item.id === itemId)
          if (from < 0 || targetIndex < 0 || targetIndex >= current.length) return current
          const next = [...current]
          const [moved] = next.splice(from, 1)
          if (!moved) return current
          next.splice(targetIndex, 0, moved)
          return next
        })
        return true
      }}
      onRemove={(itemId) => setListItems((current) => current.filter((item) => item.id !== itemId))}
      onAnnounce={onAnnounce}
    />
  )
}

function ToggleEditableList({ onAnnounce }: { readonly onAnnounce?: (message: string) => void }) {
  const [listItems, setListItems] = useState(items)
  const [editing, setEditing] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setEditing((current) => !current)}>
        {editing ? 'Done' : 'Edit list'}
      </button>
      <EditableList
        items={listItems}
        ariaLabel="Test list"
        editing={editing}
        onReorder={(itemId, targetIndex) => {
          setListItems((current) => {
            const from = current.findIndex((item) => item.id === itemId)
            if (from < 0 || targetIndex < 0 || targetIndex >= current.length) return current
            const next = [...current]
            const [moved] = next.splice(from, 1)
            if (!moved) return current
            next.splice(targetIndex, 0, moved)
            return next
          })
          return true
        }}
        onRemove={(itemId) => setListItems((current) => current.filter((item) => item.id !== itemId))}
        onAnnounce={onAnnounce}
      />
    </>
  )
}

function EscapeAwareEditableList({
  onLeave,
  onAnnounce,
}: {
  readonly onLeave: () => void
  readonly onAnnounce?: (message: string) => void
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest('[role="listbox"], [data-menu-open="true"], [data-owns-escape="true"]')) return
      event.preventDefault()
      event.stopPropagation()
      onLeave()
    }
    window.addEventListener('keydown', closeOnEscape, true)
    return () => window.removeEventListener('keydown', closeOnEscape, true)
  }, [onLeave])
  return <StatefulEditableList onAnnounce={onAnnounce} />
}

const rowTexts = (): (string | null)[] => screen.getAllByRole('listitem').map((row) => row.textContent)

afterEach(cleanup)

describe('EditableList', () => {
  it('reorders with the grip handle keyboard and keeps focus in the moved row', async () => {
    const user = userEvent.setup()
    const onAnnounce = vi.fn()
    render(<StatefulEditableList onAnnounce={onAnnounce} />)

    const handle = screen.getByRole('button', { name: 'Reorder Beta' })
    handle.focus()
    await user.keyboard('{Space}{ArrowUp}{Enter}')

    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['bBeta', 'aAlpha', 'cGamma'])
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reorder Beta' }))
    expect(onAnnounce).toHaveBeenLastCalledWith('Beta moved to position 1 of 3.')
  })

  it('hides edit controls outside edit mode and exposes row trailing content', () => {
    const onRemove = vi.fn()
    render(
      <EditableList
        items={[{ ...items[0]!, trailing: <button type="button">Action</button> }]}
        ariaLabel="Test list"
        editing={false}
        onReorder={() => true}
        onRemove={onRemove}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Reorder Alpha' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove Alpha' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Action' })).toBeTruthy()
  })

  it('drops an unfinished keyboard reorder when the picked item is removed', async () => {
    const user = userEvent.setup()
    const onAnnounce = vi.fn()
    render(<StatefulEditableList onAnnounce={onAnnounce} />)

    screen.getByRole('button', { name: 'Reorder Gamma' }).focus()
    await user.keyboard('{Enter}{ArrowUp}')
    expect(rowTexts()).toEqual(['aAlpha', 'cGamma', 'bBeta'])

    await user.click(screen.getByRole('button', { name: 'Remove Gamma' }))

    expect(rowTexts()).toEqual(['aAlpha', 'bBeta'])
    expect((screen.getByRole('button', { name: 'Reorder Alpha' }) as HTMLButtonElement).disabled).toBe(false)
    expect((screen.getByRole('button', { name: 'Reorder Beta' }) as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByRole('list', { name: 'Test list' }).getAttribute('data-owns-escape')).toBeNull()

    screen.getByRole('button', { name: 'Reorder Beta' }).focus()
    await user.keyboard('{Enter}')
    expect(onAnnounce).toHaveBeenLastCalledWith('Picked up Beta, position 2 of 2. Use the arrow keys to move it. Press Enter or Space to save, or Escape to cancel.')
  })

  it('re-enables the other handles after removing a picked-up item without moving', async () => {
    const user = userEvent.setup()
    render(<StatefulEditableList />)

    screen.getByRole('button', { name: 'Reorder Alpha' }).focus()
    await user.keyboard('{Enter}')

    expect((screen.getByRole('button', { name: 'Reorder Beta' }) as HTMLButtonElement).disabled).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Remove Alpha' }))

    expect(rowTexts()).toEqual(['bBeta', 'cGamma'])
    expect((screen.getByRole('button', { name: 'Reorder Beta' }) as HTMLButtonElement).disabled).toBe(false)
    expect((screen.getByRole('button', { name: 'Reorder Gamma' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('drops the preview order when edit mode ends mid-move', async () => {
    const user = userEvent.setup()
    render(<ToggleEditableList />)

    screen.getByRole('button', { name: 'Reorder Beta' }).focus()
    await user.keyboard('{Enter}{ArrowUp}')
    expect(rowTexts()).toEqual(['bBeta', 'aAlpha', 'cGamma'])

    await user.click(screen.getByRole('button', { name: 'Done' }))

    expect(rowTexts()).toEqual(['aAlpha', 'bBeta', 'cGamma'])
    expect(screen.queryByRole('button', { name: 'Reorder Alpha' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Edit list' }))
    expect(rowTexts()).toEqual(['aAlpha', 'bBeta', 'cGamma'])
    expect((screen.getByRole('button', { name: 'Reorder Alpha' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('lets Escape cancel a reorder before the More panel closes', async () => {
    const user = userEvent.setup()
    const onLeave = vi.fn()
    const onAnnounce = vi.fn()
    render(<EscapeAwareEditableList onLeave={onLeave} onAnnounce={onAnnounce} />)

    screen.getByRole('button', { name: 'Reorder Beta' }).focus()
    await user.keyboard('{Enter}{ArrowUp}')
    expect(screen.getByRole('list', { name: 'Test list' }).getAttribute('data-owns-escape')).toBe('true')

    await user.keyboard('{Escape}')

    expect(onLeave).not.toHaveBeenCalled()
    expect(rowTexts()).toEqual(['aAlpha', 'bBeta', 'cGamma'])
    expect(onAnnounce).toHaveBeenLastCalledWith('Reordering Beta canceled.')
    expect(screen.getByRole('list', { name: 'Test list' }).getAttribute('data-owns-escape')).toBeNull()

    await user.keyboard('{Escape}')
    expect(onLeave).toHaveBeenCalledTimes(1)
  })
})
