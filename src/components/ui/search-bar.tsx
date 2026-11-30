import { Search } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'

export interface SearchBarProps {
  /** Called with the trimmed query when the form is submitted. */
  onSearch: (query: string) => void
  placeholder?: string
  defaultValue?: string
  /** Accessible label for the input (visually hidden). */
  label?: string
  size?: 'md' | 'lg'
  className?: string
}

/** Rounded search field with an attached primary Search button. */
export function SearchBar({
  onSearch,
  placeholder = 'Search universities, countries or programs...',
  defaultValue = '',
  label = 'Search universities, countries or programmes',
  size = 'lg',
  className,
}: SearchBarProps) {
  const [value, setValue] = useState(defaultValue)
  const inputId = useId()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSearch(value.trim())
  }

  const lg = size === 'lg'

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={cn(
        'flex w-full items-center gap-2 rounded-2xl border border-line bg-white p-1.5 shadow-soft',
        'transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:shadow-lift focus-within:ring-4 focus-within:ring-primary/10',
        lg && 'sm:rounded-[1.25rem] sm:p-2',
        className,
      )}
    >
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Search className="ml-3 size-5 shrink-0 text-ink-muted" aria-hidden="true" />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        className={cn(
          'h-11 min-w-0 flex-1 bg-transparent text-[0.9375rem] text-ink placeholder:text-ink-muted focus:outline-none',
          lg && 'sm:h-12 sm:text-base',
          '[&::-webkit-search-cancel-button]:hidden',
        )}
      />
      <Button type="submit" size={lg ? 'md' : 'sm'} className={cn(lg && 'sm:h-12 sm:px-7')}>
        <Search className="sm:hidden" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Search</span>
      </Button>
    </form>
  )
}
