import { useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../../../ui/button'
import { EditableList } from '../../../ui/editable-list'
import { FavoriteIcon } from '../../../ui/icons'
import { SavedListHeader } from '../../../ui/saved-list-header'

export interface FavoriteStopSummary {
  readonly id: string
  readonly name: string
}

interface FavouritesSectionProps {
  readonly stops: readonly FavoriteStopSummary[]
  readonly onReorderFavorite: (stopId: string, targetIndex: number) => boolean
  readonly onRemoveFavorite: (stopId: string) => void
  readonly onClearFavorites: () => void
}

export function FavouritesSection({
  stops,
  onReorderFavorite,
  onRemoveFavorite,
  onClearFavorites,
}: FavouritesSectionProps) {
  const [editingList, setEditingList] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const listHeadingRef = useRef<HTMLHeadingElement>(null)
  const emptyMessageRef = useRef<HTMLParagraphElement>(null)
  const pendingRemoveFocusRef = useRef(false)
  const editing = editingList && stops.length > 0

  useLayoutEffect(() => {
    if (!pendingRemoveFocusRef.current) return
    pendingRemoveFocusRef.current = false
    const focusTarget = listHeadingRef.current ?? emptyMessageRef.current
    focusTarget?.focus()
  })

  const clearAllStops = (): void => {
    if (!window.confirm('Clear all favourite bus stops?')) return
    pendingRemoveFocusRef.current = true
    onClearFavorites()
    setEditingList(false)
    setAnnouncement('Favourites cleared.')
  }

  const removeStop = (stopId: string): void => {
    const stop = stops.find(({ id }) => id === stopId)
    pendingRemoveFocusRef.current = true
    setAnnouncement(stop ? `${stop.name} removed.` : '')
    onRemoveFavorite(stopId)
  }

  return (
    <div className="settings-favourites">
      {stops.length === 0 ? (
        <p ref={emptyMessageRef} tabIndex={-1}>No favourites yet.</p>
      ) : (
        <div className="settings-favourite-card">
          <SavedListHeader
            headingRef={listHeadingRef}
            title="Favourite stops"
            count={stops.length}
            trailing={(
              <Button
                className="settings-favourites-edit"
                label={editing ? 'Done' : 'Edit list'}
                variant="ghost"
                pressed={editing}
                onClick={() => {
                  setEditingList((current) => !current)
                  setAnnouncement('')
                }}
              />
            )}
          />
          <div className="settings-favourite-preview">
            <EditableList
              className="settings-favourite-list"
              ariaLabel="Favourite bus stops"
              editing={editing}
              items={stops.map((stop) => ({
                id: stop.id,
                title: stop.name,
                leading: <span className="settings-favourite-icon"><FavoriteIcon filled /></span>,
                className: 'settings-favourite-row',
                reorderLabel: `Reorder ${stop.name}`,
                removeLabel: `Remove ${stop.name} from favourites`,
              }))}
              onReorder={onReorderFavorite}
              onRemove={removeStop}
              onAnnounce={setAnnouncement}
            />
          </div>
          {editing && (
            <div className="settings-favourites-actions">
              <Button
                className="settings-favourites-clear"
                label="Clear all"
                variant="secondary"
                onClick={clearAllStops}
              />
            </div>
          )}
        </div>
      )}
      {announcement && <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>}
    </div>
  )
}
