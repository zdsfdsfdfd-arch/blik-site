import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  CheckCircle2,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareText,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { AdminStats } from '../../types/api'
import { useAdminAuth } from '../session'
import { ShellContext, type ToastTone } from '../shell'
import { useAdminQuery } from '../useAdminQuery'

interface NavEntry {
  to: string
  label: string
  icon: LucideIcon
  badge?: (stats: AdminStats) => number
}

const NAV: NavEntry[] = [
  { to: '/admin', label: 'Обзор', icon: LayoutDashboard },
  { to: '/admin/bookings', label: 'Заявки', icon: Inbox, badge: (stats) => stats.bookings.byStatus.new },
  { to: '/admin/tours', label: 'Туры', icon: Map },
  { to: '/admin/reviews', label: 'Отзывы', icon: MessageSquareText, badge: (stats) => stats.reviewsPending },
]

interface Toast {
  id: number
  message: string
  tone: ToastTone
}

function Sidebar({ stats, onNavigate }: { stats?: AdminStats; onNavigate?: () => void }) {
  const { session, logout } = useAdminAuth()
  return (
    <div className="flex h-full flex-col bg-ink text-paper">
      <div className="flex h-16 items-center gap-2 px-6">
        <Link to="/admin" onClick={onNavigate} className="font-display text-xl font-extrabold tracking-[-0.06em]">
          PLAN
        </Link>
        <span className="eyebrow rounded-full border border-paper/20 px-2 py-0.5 text-[0.625rem] text-paper/70">Admin</span>
      </div>

      <nav aria-label="Разделы админ-панели" className="flex-1 px-3 py-4">
        <ul className="space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon
            const count = stats && item.badge ? item.badge(stats) : 0
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/admin'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                      isActive ? 'bg-paper/10 text-paper' : 'text-paper/65 hover:bg-paper/5 hover:text-paper'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  <span className="flex-1">{item.label}</span>
                  {count > 0 && (
                    <span
                      className="min-w-6 rounded-full bg-sand px-1.5 py-0.5 text-center text-xs font-semibold text-ink tabular-nums"
                      aria-label={`${count} требуют внимания`}
                    >
                      {count}
                    </span>
                  )}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t border-paper/10 p-4">
        <p className="truncate text-sm font-medium">{session?.admin.name}</p>
        <p className="truncate text-xs text-paper/55">{session?.admin.email}</p>
        <div className="mt-4 flex gap-2">
          <a
            href={import.meta.env.BASE_URL}
            target="_blank"
            rel="noreferrer"
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-paper/15 text-xs font-medium text-paper/80 transition-colors hover:bg-paper/5 hover:text-paper"
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Сайт
          </a>
          <button
            type="button"
            onClick={logout}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-paper/15 text-xs font-medium text-paper/80 transition-colors hover:bg-paper/5 hover:text-paper"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Выйти
          </button>
        </div>
      </div>
    </div>
  )
}

export function AdminLayout() {
  const { data: stats, reload } = useAdminQuery<AdminStats>('/admin/stats')
  const [menuOpen, setMenuOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)
  const { pathname } = useLocation()

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextId.current++
    setToasts((list) => [...list.slice(-2), { id, message, tone }])
    window.setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), 3500)
  }, [])

  useEffect(() => {
    document.body.classList.toggle('menu-open', menuOpen)
    return () => document.body.classList.remove('menu-open')
  }, [menuOpen])

  const shell = useMemo(() => ({ notify, refreshCounters: reload }), [notify, reload])
  const current = NAV.find((item) => (item.to === '/admin' ? pathname === '/admin' : pathname.startsWith(item.to)))

  return (
    <ShellContext.Provider value={shell}>
      <div className="min-h-dvh bg-paper text-ink lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh lg:block">
          <Sidebar stats={stats} />
        </aside>

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Открыть меню"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-line"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <span className="font-display text-sm font-semibold">{current?.label ?? 'Админ-панель'}</span>
          <span className="font-display text-base font-extrabold tracking-[-0.06em]">PLAN</span>
        </header>

        <AnimatePresence>
          {menuOpen && (
            <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <button type="button" aria-label="Закрыть меню" className="absolute inset-0 bg-ink/40" onClick={() => setMenuOpen(false)} />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Меню админ-панели"
                className="absolute inset-y-0 left-0 w-72 max-w-[85vw]"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              >
                <Sidebar stats={stats} onNavigate={() => setMenuOpen(false)} />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Закрыть меню"
                  className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-lg text-paper/80"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <main id="main" className="min-w-0 px-4 py-6 sm:px-8 sm:py-8 xl:px-12 xl:py-10">
          <Outlet />
        </main>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:left-auto">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={`pointer-events-auto flex max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-soft ${
                toast.tone === 'error' ? 'bg-[#a5281b] text-white' : 'bg-ink text-paper'
              }`}
            >
              {toast.tone === 'error' ? (
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sand" strokeWidth={2} aria-hidden="true" />
              )}
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ShellContext.Provider>
  )
}
