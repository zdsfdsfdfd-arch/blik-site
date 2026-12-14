interface Option<T extends string> {
  value: T
  label: string
  count?: number
}

interface SegmentedProps<T extends string> {
  label: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}

/** Filter tabs with counters; scrolls sideways on narrow screens instead of wrapping. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
              active ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2'
            }`}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={`text-xs tabular-nums ${active ? 'text-paper/70' : 'text-muted'}`}>{option.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
