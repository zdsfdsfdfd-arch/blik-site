import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

interface StatCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  to?: string
}

/** KPI tile: label, value, optional context line. Clickable when it leads to a filtered list. */
export function StatCard({ label, value, hint, to }: StatCardProps) {
  const body = (
    <>
      <p className="flex items-center justify-between gap-2 text-sm text-muted">
        {label}
        {to && <ArrowUpRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={1.75} aria-hidden="true" />}
      </p>
      <p className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-[2.125rem]">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </>
  )
  const className = 'group block rounded-2xl border border-line bg-white/70 p-5 transition-colors'
  return to ? (
    <Link to={to} className={`${className} hover:border-ink/30`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}
