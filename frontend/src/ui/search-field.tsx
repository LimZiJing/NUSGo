import { useImperativeHandle, useRef, type InputHTMLAttributes, type Ref } from 'react'
import { IconButton } from './button'
import { CloseIcon, SearchIcon } from './icons'

interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  readonly inputRef?: Ref<HTMLInputElement>
  /** Renders the shared clear icon button while the field has a value. */
  readonly onClear?: () => void
  readonly clearLabel?: string
}

export function SearchField({
  inputRef,
  onClear,
  clearLabel = 'Clear search',
  ...inputProps
}: SearchFieldProps) {
  const internalRef = useRef<HTMLInputElement>(null)
  useImperativeHandle(inputRef, () => internalRef.current as HTMLInputElement)
  const hasValue = inputProps.value !== undefined && inputProps.value !== null
    && String(inputProps.value).length > 0
  const showClear = Boolean(onClear && hasValue)

  return (
    <span className={`search-field${showClear ? ' search-field--clear' : ''}`}>
      <SearchIcon className="search-field-icon" />
      <input {...inputProps} ref={internalRef} type="search" />
      {showClear && (
        <IconButton
          variant="plain"
          className="search-field-clear"
          label={clearLabel}
          icon={<CloseIcon />}
          onClick={() => {
            onClear?.()
            internalRef.current?.focus()
          }}
        />
      )}
    </span>
  )
}
