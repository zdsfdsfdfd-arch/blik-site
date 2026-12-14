import type { ReactNode } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-[#b23b2a]/25 bg-[#b23b2a]/5 p-5 text-sm text-[#8c2a1c]">
      <span className="flex items-center gap-2 font-medium">
        <TriangleAlert className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        {message}
      </span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline">
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          Повторить
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <span className="text-muted">{icon}</span>
      <p className="mt-4 font-display font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
    </div>
  )
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Загрузка">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton h-14 rounded-xl" />
      ))}
    </div>
  )
}
