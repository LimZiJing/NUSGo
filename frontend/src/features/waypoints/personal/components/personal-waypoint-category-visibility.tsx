import { useMemo, useState } from 'react'
import type { Ref } from 'react'
import type { PersonalWaypointCategoryOption } from '../../../../domain/waypoints/personal/personal-waypoint-category-visibility'
import { Button, IconButton } from '../../../../ui/button'
import { CheckIcon, CloseIcon, FolderIcon, ListFilterIcon } from '../../../../ui/icons'
import { SearchField } from '../../../../ui/search-field'

export function PersonalWaypointCategoryVisibility({
  categories,
  hiddenCategories,
  draftHiddenCategories,
  pickerOpen,
  onTogglePicker,
  onSetCategoryVisible,
  triggerRef,
  onClear,
  onCancel,
  onDone,
}: {
  readonly categories: readonly PersonalWaypointCategoryOption[]
  readonly hiddenCategories: readonly string[]
  readonly draftHiddenCategories: readonly string[]
  readonly pickerOpen: boolean
  readonly onTogglePicker: () => void
  readonly onSetCategoryVisible: (category: string, visible: boolean) => void
  readonly triggerRef?: Ref<HTMLButtonElement>
  readonly onClear: () => void
  readonly onCancel: () => void
  readonly onDone: () => void
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const draftHidden = useMemo(() => new Set(draftHiddenCategories), [draftHiddenCategories])
  const committedHidden = useMemo(() => new Set(hiddenCategories), [hiddenCategories])
  const selectedCount = categories.filter(({ category }) => !draftHidden.has(category)).length
  const unselectedCategories = categories.filter(({ category }) => draftHidden.has(category))
  const query = searchQuery.trim().toLocaleLowerCase()
  const visibleCategories = categories.filter(
    ({ category }) => category.toLocaleLowerCase().includes(query),
  )
  const hasPendingChanges = categories.some(({ category }) => draftHidden.has(category) !== committedHidden.has(category))

  return <section className="personal-waypoint-visibility" aria-label="Category filters">
    <IconButton
      className="personal-waypoint-visibility-trigger"
      label="Filter categories"
      title="Filter categories"
      icon={<ListFilterIcon />}
      variant="secondary"
      expanded={pickerOpen}
      controls="personal-waypoint-category-picker"
      onClick={onTogglePicker}
      ref={triggerRef}
    />
    <div className="personal-waypoint-category-picker" id="personal-waypoint-category-picker" hidden={!pickerOpen}>
      <div className="personal-waypoint-filter-head">
        <FolderIcon className="personal-waypoint-filter-head-icon" />
        <h3 id="personal-waypoint-filter-heading">
          Selected ({selectedCount}/{categories.length})
          {hasPendingChanges && <span className="personal-waypoint-visibility-pending"> · Changes pending</span>}
        </h3>
      </div>
      <div className="personal-waypoint-category-search">
        <SearchField
          aria-label="Search categories"
          placeholder="Search..."
          value={searchQuery}
          onClear={() => setSearchQuery('')}
          onChange={(event) => setSearchQuery(event.target.value)}
        />
      </div>
      <div className="personal-waypoint-category-options" role="group" aria-label="Category map visibility">
        {visibleCategories.map(({ category, waypointCount }) => (
          <label className="personal-waypoint-category-option" key={category}>
            <span className="personal-waypoint-category-folder" aria-hidden="true">
              <FolderIcon />
            </span>
            <span className="personal-waypoint-category-name">{category}</span>
            <span className="personal-waypoint-category-count">{waypointCount}</span>
            <input
              type="checkbox"
              checked={!draftHidden.has(category)}
              aria-label={`Show ${category} markers`}
              onChange={(event) => onSetCategoryVisible(category, event.target.checked)}
            />
          </label>
        ))}
        {visibleCategories.length === 0 && (
          <p className="personal-waypoint-category-empty" role="status">No categories match your search.</p>
        )}
      </div>
      <div className="personal-waypoint-visibility-actions">
        <div className="personal-waypoint-visibility-actions-start">
          <Button
            label="Clear"
            icon={<CloseIcon />}
            variant="ghost"
            onClick={onClear}
            disabled={selectedCount === 0}
          />
          {unselectedCategories.length > 0 && <Button
            label="Show all"
            icon={<CheckIcon />}
            variant="ghost"
            onClick={() => categories.forEach(({ category }) => onSetCategoryVisible(category, true))}
          />}
        </div>
        <div className="personal-waypoint-visibility-actions-end">
          <Button label="Cancel" onClick={onCancel} />
          <Button label={`Apply (${selectedCount})`} variant="primary" onClick={onDone} />
        </div>
      </div>
    </div>
  </section>
}
