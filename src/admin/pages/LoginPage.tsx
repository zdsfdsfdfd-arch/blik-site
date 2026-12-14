import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowLeft, LockKeyhole } from 'lucide-react'
import { useSeo } from '../../hooks/useSeo'
import { useAdminAuth } from '../session'

const inputClass =
  'h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none transition-colors focus:border-ocean'

export function LoginPage() {
  useSeo('Вход · Админ-панель')
  const { session, login } = useAdminAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/admin'
  if (session) return <Navigate to={from.startsWith('/admin') ? from : '/admin'} replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await login(email, password)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось войти')
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-dvh bg-paper lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink text-paper lg:flex lg:flex-col lg:justify-between lg:p-12">
        <span className="font-display text-2xl font-extrabold tracking-[-0.06em]">PLAN</span>
        <div>
          <p className="eyebrow text-sand">Админ-панель</p>
          <p className="mt-4 max-w-md font-display text-4xl font-semibold leading-tight tracking-[-0.03em]">
            Заявки, туры и отзывы — в одном месте.
          </p>
        </div>
        <p className="text-xs text-paper/50">Доступ только для сотрудников PLAN</p>
      </div>

      <div className="flex flex-col justify-center px-5 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            На сайт
          </Link>
          <span className="mt-10 flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-paper">
            <LockKeyhole className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.03em]">Вход для сотрудников</h1>
          <p className="mt-2 text-sm text-muted">Используйте рабочий email и пароль.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">Email</span>
              <input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">Пароль</span>
              <input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-[#b23b2a]/10 px-3 py-2 text-sm text-[#8c2a1c]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-lg bg-ink text-sm font-semibold text-paper transition-colors hover:bg-ocean disabled:opacity-60"
            >
              {submitting ? 'Входим…' : 'Войти'}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}
