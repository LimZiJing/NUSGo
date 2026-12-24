import './editable-list.css'
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { arrayMove, move } from '@dnd-kit/helpers'
import { DragDropProvider, PointerSensor } from '@dnd-kit/react'
import type { DragEndEvent } from '@dnd-kit/react'
import { useSortable } from '@dnd-kit/react/sortable'
import { IconButton } from './button'
import { joinClassNames } from './class-names'
import { CloseIcon, GripVerticalIcon } from './icons'
import { SavedListRow } from './saved-list-row'

export interface EditableListItem {
  readonly id: string
  readonly title: string
  readonly subtitle?: ReactNode
  readonly leading: ReactNode
  readonly className?: string
  readonly onSelect?: () => void
  readonly selectLabel?: string
  /** Shown in place of edit controls when the list is not in edit mode. */
  readonly trailing?: ReactNode
  readonly removeLabel: string
  readonly reorderLabel: string
}

interface EditableListProps {
  readonly items: readonly EditableListItem[]
  readonly ariaLabel: string
  readonly className?: string
  readonly editing: boolean
  /** Reordering stays available only while the visible list matches the saved order. */
  readonly canReorder?: boolean
  readonly listTabIndex?: number
  readonly onReorder: (itemId: string, targetIndex: number) => boolean
  readonly onRemove: (itemId: string) => void
  readonly onAnnounce?: (message: string) => void
}

interface KeyboardReorderState {
  readonly itemId: string
  readonly startIndex: number
  readonly currentIndex: number
  /** Item ids at pickup time, so a changed order drops the unfinished move. */
  readonly orderKey: string
}

function getItemsOrderKey(items: readonly EditableListItem[]): string {
  return items.map(({ id }) => id).join('\u0000')
}

interface EditableListRowProps {
  readonly item: EditableListItem
  readonly editing: boolean
  readonly canReorder: boolean
  readonly keyboardReorderActive: boolean
  readonly keyboardReordering: boolean
  readonly instructionsId: string
  readonly onHandleKeyDown: (itemId: string, event: KeyboardEvent<HTMLButtonElement>) => void
  readonly registerHandleRef: (itemId: string, element: HTMLButtonElement | null) => void
  readonly onRemove: (itemId: string) => void
  readonly rowRef?: Ref<HTMLLIElement>
  readonly sortableHandleRef?: (element: Element | null) => void
  readonly isDragging?: boolean
}

function EditableListRow({
  item,
  editing,
  canReorder,
  keyboardReorderActive,
  keyboardReordering,
  instructionsId,
  onHandleKeyDown,
  registerHandleRef,
  onRemove,
  rowRef,
  sortableHandleRef,
  isDragging = false,
}: EditableListRowProps) {
  const setHandleRef = useCallback((element: HTMLButtonElement | null): void => {
    sortableHandleRef?.(element)
    registerHandleRef(item.id, element)
  }, [item.id, registerHandleRef, sortableHandleRef])

  const handleDisabled = !canReorder || keyboardReorderActive

  return (
    <SavedListRow
      rowRef={rowRef}
      className={joinClassNames(
        'editable-list-row',
        item.className,
        isDragging ? 'editable-list-row-dragging' : undefined,
      )}
      density="compact"
      leading={<>
        {editing && (
          <IconButton
            className={joinClassNames(
              'editable-list-grip',
              keyboardReordering ? 'editable-list-grip-active' : undefined,
            )}
            label={item.reorderLabel}
            icon={<GripVerticalIcon />}
            variant="quiet"
            onClick={() => undefined}
            onKeyDown={(event) => onHandleKeyDown(item.id, event)}
            ariaDescribedBy={instructionsId}
            ariaKeyShortcuts="Space Enter ArrowUp ArrowDown Escape"
            disabled={handleDisabled}
            ref={setHandleRef}
          />
        )}
        {item.leading}
      </>}
      title={item.title}
      subtitle={item.subtitle}
      onSelect={item.onSelect}
      selectLabel={item.selectLabel}
      trailing={editing ? (
        <div className="editable-list-row-actions">
          <IconButton
            className="editable-list-remove"
            label={item.removeLabel}
            icon={<CloseIcon />}
            onClick={() => onRemove(item.id)}
          />
        </div>
      ) : item.trailing}
    />
  )
}

function SortableEditableListRow({
  index,
  ...props
}: EditableListRowProps & { readonly index: number }) {
  const { ref, handleRef, isDragging } = useSortable({ id: props.item.id, index })

  return (
    <EditableListRow
      {...props}
      rowRef={ref}
      sortableHandleRef={handleRef}
      isDragging={isDragging}
    />
  )
}

/**
 * Shared edit-list rows: a grip handle for pointer and keyboard reordering plus a Remove action.
 * Used by saved favourites and Personal Waypoints so both lists edit the same way.
 */
export function EditableList({
  items,
  ariaLabel,
  className,
  editing,
  canReorder,
  listTabIndex,
  onReorder,
  onRemove,
  onAnnounce,
}: EditableListProps) {
  const instructionsId = useId()
  const [keyboardReorder, setKeyboardReorder] = useState<KeyboardReorderState | null>(null)
  const [dragging, setDragging] = useState(false)
  const handleRefs = useRef(new Map<string, HTMLButtonElement>())
  const pendingReorderFocusRef = useRef<string | null>(null)
  const reorderEnabled = editing && (canReorder ?? items.length > 1)
  const orderKey = getItemsOrderKey(items)
  const activeKeyboardReorder = keyboardReorder
    && reorderEnabled
    && keyboardReorder.orderKey === orderKey
    && keyboardReorder.startIndex >= 0
    && keyboardReorder.currentIndex >= 0
    && keyboardReorder.startIndex < items.length
    && keyboardReorder.currentIndex < items.length
    && items.some(({ id }) => id === keyboardReorder.itemId)
    ? keyboardReorder
    : null

  useLayoutEffect(() => {
    const itemId = pendingReorderFocusRef.current
    if (!itemId) return
    pendingReorderFocusRef.current = null
    handleRefs.current.get(itemId)?.focus()
  })

  const registerHandleRef = useCallback((itemId: string, element: HTMLButtonElement | null) => {
    if (element) handleRefs.current.set(itemId, element)
    else handleRefs.current.delete(itemId)
  }, [])

  const handleReorderKeyDown = (
    itemId: string,
    event: KeyboardEvent<HTMLButtonElement>,
  ): void => {
    if (!reorderEnabled) return
    const startIndex = items.findIndex(({ id }) => id === itemId)
    const item = items[startIndex]
    if (!item || startIndex < 0) return
    const isSpaceKey = event.key === ' ' || event.key === 'Space' || event.code === 'Space'

    if (activeKeyboardReorder) {
      if (activeKeyboardReorder.itemId !== itemId) return

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
        const direction = event.key === 'ArrowUp' ? -1 : 1
        const currentIndex = Math.max(0, Math.min(items.length - 1, activeKeyboardReorder.currentIndex + direction))
        if (currentIndex === activeKeyboardReorder.currentIndex) {
          onAnnounce?.(`${item.title} is at position ${currentIndex + 1} of ${items.length}.`)
          return
        }
        setKeyboardReorder({ ...activeKeyboardReorder, currentIndex })
        onAnnounce?.(`${item.title}, position ${currentIndex + 1} of ${items.length}.`)
        return
      }

      if (event.key === 'Escape') {
        event.preventDefault()
        setKeyboardReorder(null)
        onAnnounce?.(`Reordering ${item.title} canceled.`)
        return
      }

      if (isSpaceKey || event.key === 'Enter') {
        event.preventDefault()
        const targetIndex = activeKeyboardReorder.currentIndex
        setKeyboardReorder(null)
        if (targetIndex === activeKeyboardReorder.startIndex) {
          onAnnounce?.(`${item.title} remains at position ${targetIndex + 1} of ${items.length}.`)
          return
        }
        if (!onReorder(itemId, targetIndex)) {
          onAnnounce?.(`Could not save the new position for ${item.title}.`)
          return
        }
        pendingReorderFocusRef.current = itemId
        onAnnounce?.(`${item.title} moved to position ${targetIndex + 1} of ${items.length}.`)
      }
      return
    }

    if (!isSpaceKey && event.key !== 'Enter') return
    event.preventDefault()
    setKeyboardReorder({ itemId, startIndex, currentIndex: startIndex, orderKey })
    onAnnounce?.(`Picked up ${item.title}, position ${startIndex + 1} of ${items.length}. Use the arrow keys to move it. Press Enter or Space to save, or Escape to cancel.`)
  }

  const previewItems = activeKeyboardReorder
    ? arrayMove([...items], activeKeyboardReorder.startIndex, activeKeyboardReorder.currentIndex)
    : items

  const handleDragEnd = (event: DragEndEvent): void => {
    const source = event.operation.source
    if (!source) return
    const itemId = String(source.id)
    const item = items.find(({ id }) => id === itemId)
    const originalIndex = items.findIndex(({ id }) => id === itemId)
    if (!item || originalIndex < 0) return
    const focusHandle = (): void => {
      handleRefs.current.get(itemId)?.focus()
    }

    if (event.canceled || !event.operation.target || !reorderEnabled) {
      onAnnounce?.(`Reordering ${item.title} canceled.`)
      focusHandle()
      return
    }

    const reordered = move([...items], event)
    const targetIndex = reordered.findIndex(({ id }) => id === itemId)
    if (targetIndex < 0 || targetIndex === originalIndex) {
      onAnnounce?.(`${item.title} remains at position ${originalIndex + 1} of ${items.length}.`)
      focusHandle()
      return
    }

    if (!onReorder(itemId, targetIndex)) {
      onAnnounce?.(`Could not save the new position for ${item.title}.`)
      focusHandle()
      return
    }

    pendingReorderFocusRef.current = itemId
    onAnnounce?.(`${item.title} moved to position ${targetIndex + 1} of ${items.length}.`)
  }

  const ownsEscape = activeKeyboardReorder !== null || (dragging && reorderEnabled)

  // Drop a pickup whose item vanished or whose list left edit mode, so it can't crash or linger.
  // Adjusting state during render is React's documented reset-on-prop-change pattern.
  const [resetGuard, setResetGuard] = useState({ orderKey, reorderEnabled })
  if (resetGuard.orderKey !== orderKey || resetGuard.reorderEnabled !== reorderEnabled) {
    setResetGuard({ orderKey, reorderEnabled })
    if (keyboardReorder !== null) setKeyboardReorder(null)
    if (dragging && !reorderEnabled) setDragging(false)
  }

  const list = (
    <ul
      className={joinClassNames('editable-list', className)}
      tabIndex={listTabIndex}
      data-editing={editing ? 'true' : 'false'}
      data-owns-escape={ownsEscape ? 'true' : undefined}
      aria-label={ariaLabel}
    >
      {previewItems.map((item, index) => {
        const rowProps = {
          item,
          editing,
          canReorder: reorderEnabled,
          keyboardReorderActive: Boolean(activeKeyboardReorder && activeKeyboardReorder.itemId !== item.id),
          keyboardReordering: activeKeyboardReorder?.itemId === item.id,
          instructionsId,
          onHandleKeyDown: handleReorderKeyDown,
          registerHandleRef,
          onRemove,
        }
        return reorderEnabled
          ? <SortableEditableListRow key={item.id} index={index} {...rowProps} />
          : <EditableListRow key={item.id} {...rowProps} />
      })}
    </ul>
  )

  return (
    <>
      {editing && (
        <p id={instructionsId} className="visually-hidden">
          Press Space or Enter to start reordering. Use the Up and Down arrow keys to change position. Press Space or Enter to save, or Escape to cancel.
        </p>
      )}
      {reorderEnabled
        ? (
            <DragDropProvider
              sensors={[PointerSensor]}
              onDragStart={() => setDragging(true)}
              onDragEnd={(event) => {
                setDragging(false)
                handleDragEnd(event)
              }}
            >
              {list}
            </DragDropProvider>
          )
        : list}
    </>
  )
}
