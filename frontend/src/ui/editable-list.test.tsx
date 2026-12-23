// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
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
})
