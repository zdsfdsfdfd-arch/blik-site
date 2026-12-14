import { useState, type ReactNode } from 'react'
import { plural } from '../../lib/format'
import { formatShortDate } from '../format'

/** Single-series hue: ocean blue checked against the panel surface (lightness band and 3:1 contrast). */
const BAR = '#2a62c4'
const BAR_HOVER = '#4a7ed6'

const bookingsWord = (count: number) => `${count} ${plural(count, ['заявка', 'заявки', 'заявок'])}`

/** Rounds the axis maximum up to 1, 2 or 5 × 10ⁿ so ticks land on clean numbers. */
function niceMax(value: number): number {
  if (value <= 4) return 4
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find((candidate) => candidate * power >= value) ?? 10
  return step * power
}

interface DailyChartProps {
  data: { date: string; count: number }[]
}

/** Column chart of bookings per day with hover/focus tooltips and a table view. */
export function DailyBookingsChart({ data }: DailyChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const max = niceMax(Math.max(...data.map((day) => day.count), 0))
  const ticks = [max, max / 2, 0]
  const lastIndex = data.length - 1

  return (
    <div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowTable((value) => !value)}
          className="text-xs font-medium text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
          aria-pressed={showTable}
        >
          {showTable ? 'Показать график' : 'Показать таблицей'}
        </button>
      </div>

      {showTable ? (
        <table className="w-full text-sm">
          <caption className="sr-only">Заявки по дням</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="py-2 font-medium">Дата</th>
              <th scope="col" className="py-2 text-right font-medium">Заявок</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {data.map((day) => (
              <tr key={day.date} className="border-b border-line/60">
                <td className="py-1.5">{formatShortDate(day.date)}</td>
                <td className="py-1.5 text-right">{day.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex gap-3 pt-6">
          <div className="relative flex h-48 w-6 flex-col justify-between text-right text-[0.6875rem] text-muted tabular-nums" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{tick}</span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-48" aria-hidden="true">
              {ticks.map((tick, index) => (
                <div
                  key={tick}
                  className="absolute inset-x-0 h-px bg-line"
                  style={{ top: `${(index / (ticks.length - 1)) * 100}%` }}
                />
              ))}
            </div>
            <ol className="relative flex h-48 items-end" onMouseLeave={() => setActive(null)}>
              {data.map((day, index) => {
                const height = (day.count / max) * 100
                const isActive = active === index
                const label = `${index === lastIndex ? 'Сегодня' : formatShortDate(day.date)}: ${bookingsWord(day.count)}`
                return (
                  <li
                    key={day.date}
                    tabIndex={0}
                    aria-label={label}
                    onMouseEnter={() => setActive(index)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                    className="group relative flex h-full flex-1 cursor-default items-end justify-center rounded-md outline-none focus-visible:bg-paper-2"
                  >
                    {isActive && <span className="absolute inset-0 rounded-md bg-ink/[0.04]" aria-hidden="true" />}
                    {day.count > 0 && (
                      <span
                        className="relative w-[60%] max-w-6 rounded-t-[4px] transition-colors duration-150"
                        style={{ height: `${height}%`, backgroundColor: isActive ? BAR_HOVER : BAR }}
                        aria-hidden="true"
                      />
                    )}
                    {index === lastIndex && day.count > 0 && !isActive && (
                      <span
                        className="absolute text-xs font-semibold text-ink tabular-nums"
                        style={{ bottom: `calc(${height}% + 4px)` }}
                        aria-hidden="true"
                      >
                        {day.count}
                      </span>
                    )}
                    {isActive && (
                      <span
                        role="tooltip"
                        className="absolute z-10 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-center shadow-soft"
                        style={{ bottom: `calc(${Math.max(height, 0)}% + 8px)` }}
                      >
                        <span className="block text-sm font-semibold text-paper tabular-nums">{bookingsWord(day.count)}</span>
                        <span className="block text-[0.6875rem] text-paper/65">
                          {index === lastIndex ? 'сегодня' : formatShortDate(day.date)}
                        </span>
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
            <ol className="mt-2 flex text-[0.6875rem] text-muted" aria-hidden="true">
              {data.map((day, index) => (
                <li
                  key={day.date}
                  className={`flex-1 text-center ${index % 2 === lastIndex % 2 ? '' : 'invisible sm:visible'}`}
                >
                  {index === lastIndex ? 'сег.' : formatShortDate(day.date).split(' ')[0]}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  )
}

interface BarListItem {
  key: string
  label: ReactNode
  value: number
  href?: string
}

/** Horizontal bars with the value at the tip — for ranked counts such as statuses or tours. */
export function BarList({ items, emptyText }: { items: BarListItem[]; emptyText: string }) {
  const max = Math.max(...items.map((item) => item.value), 0)
  if (max === 0) return <p className="text-sm text-muted">{emptyText}</p>
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.key} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
          <span className="truncate text-sm">{item.label}</span>
          <span className="flex items-center gap-2">
            {item.value > 0 && (
              <span
                className="h-2 rounded-r-[4px]"
                style={{ width: `${(item.value / max) * 85}%`, backgroundColor: BAR }}
                aria-hidden="true"
              />
            )}
            <span className="text-sm font-medium tabular-nums">{item.value}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
