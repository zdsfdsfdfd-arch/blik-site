import { useEffect } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { ServerOff } from 'lucide-react'
import { API_ENABLED } from '../lib/api'
import { AuthProvider } from './AuthProvider'
import { AdminLayout } from './components/AdminLayout'
import { RequireAuth } from './components/RequireAuth'
import { BookingsPage } from './pages/BookingsPage'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { ReviewsPage } from './pages/ReviewsPage'
import { ToursPage } from './pages/ToursPage'

/** Keeps the staff area out of search engines. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

function StaticModeNotice() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-5">
      <div className="max-w-md text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-paper">
          <ServerOff className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-2xl font-semibold tracking-[-0.02em]">Админ-панель работает вместе с сервером</h1>
        <p className="mt-3 text-sm text-ink-2">
          Это статическая демо-версия сайта без базы данных. Запустите проект командой <code className="rounded bg-paper-2 px-1.5 py-0.5">npm run dev</code>{' '}
          или откройте версию, развёрнутую вместе с API.
        </p>
        <Link to="/" className="mt-6 inline-flex h-10 items-center rounded-lg bg-ink px-5 text-sm font-semibold text-paper">
          На сайт
        </Link>
      </div>
    </main>
  )
}

export default function AdminApp() {
  useNoIndex()
  if (!API_ENABLED) return <StaticModeNotice />

  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="bookings" element={<BookingsPage />} />
          <Route path="tours" element={<ToursPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AuthProvider>
  )
}
