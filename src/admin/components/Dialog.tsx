import { useEffect, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** "drawer" slides in from the right; "modal" is centered. */
  variant?: 'drawer' | 'modal'
}

/** Accessible dialog: Escape and backdrop close it, focus moves inside, page scroll is locked. */
export function Dialog({ open, onClose, title, description, children, footer, variant = 'modal' }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('menu-open')
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('menu-open')
      previous?.focus?.()
    }
  }, [open, onClose])

  const drawer = variant === 'drawer'

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`fixed inset-0 z-50 flex ${drawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-6'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <button type="button" aria-label="Закрыть" tabIndex={-1} className="absolute inset-0 bg-ink/40" onClick={onClose} />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className={`relative flex max-h-dvh w-full flex-col bg-paper shadow-soft outline-none ${
              drawer ? 'h-dvh max-w-xl' : 'max-h-[92dvh] max-w-lg rounded-t-2xl sm:rounded-2xl'
            }`}
            initial={drawer ? { x: '100%' } : { y: 32, opacity: 0 }}
            animate={drawer ? { x: 0 } : { y: 0, opacity: 1 }}
            exit={drawer ? { x: '100%' } : { y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">{title}</h2>
                {description && <div className="mt-1 text-sm text-muted">{description}</div>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-paper-2"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
            {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
