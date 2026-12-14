import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react'
import { useSeo } from '../../hooks/useSeo'
import { formatPrice, plural } from '../../lib/format'
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS, isBookingStatus } from '../../lib/statuses'
import type { AdminBooking, BookingList, BookingStatus } from '../../types/api'
import { PageHeader } from '../components/PageHeader'
import { Segmented } from '../components/Segmented'
import { BookingStatusBadge } from '../components/StatusBadge'
import { EmptyState, ErrorState, LoadingBlock } from '../components/States'
import { formatTravelDate, formatWhen } from '../format'
import { useShell } from '../shell'
import { useAdminQuery } from '../useAdminQuery'
import { BookingDrawer } from './BookingDrawer'

const PAGE_SIZE = 20

function BookingRow({ booking, onOpen }: { booking: AdminBooking; onOpen: () => void }) {
  return (
    <tr onClick={onOpen} className="cursor-pointer border-b border-line/70 transition-colors last:border-0 hover:bg-paper-2/70">
      <td className="py-3.5 pl-5 pr-3">
        <button type="button" onClick={onOpen} className="text-left font-medium text-ocean hover:underline">
          {booking.reference}
        </button>
        <span className="block text-xs text-muted">{formatWhen(booking.createdAt)}</span>
      </td>
      <td className="px-3 py-3.5">
        <span className="block font-medium">{booking.name}</span>
        <span className="block text-xs text-muted tabular-nums">{booking.phone}</span>
      </td>
      <td className="max-w-56 px-3 py-3.5">
        <span className="block truncate">{booking.tourTitle ?? booking.destination}</span>
      </td>
      <td className="px-3 py-3.5 whitespace-nowrap">
        <span className="block">{formatTravelDate(booking.travelDate)}</span>
        <span className="block text-xs text-muted">
          {booking.travellers} чел.
        </span>
      </td>
      <td className="px-3 py-3.5 text-right tabular-nums whitespace-nowrap">
        {booking.estimatedValue ? formatPrice(booking.estimatedValue) : <span className="text-muted">—</span>}
      </td>
      <td className="py-3.5 pl-3 pr-5">
        <BookingStatusBadge status={booking.status} />
      </td>
    </tr>
  )
}

function BookingCard({ booking, onOpen }: { booking: AdminBooking; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="w-full rounded-2xl border border-line bg-white/70 p-4 text-left transition-colors hover:border-ink/30"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate font-medium">{booking.name}</span>
            <span className="block text-xs text-muted">
              {booking.reference} · {formatWhen(booking.createdAt)}
            </span>
          </span>
          <BookingStatusBadge status={booking.status} />
        </span>
        <span className="mt-3 block truncate text-sm">{booking.tourTitle ?? booking.destination}</span>
        <span className="mt-1 flex justify-between text-xs text-muted">
          <span>
            {formatTravelDate(booking.travelDate)} · {booking.travellers} чел.
          </span>
          {booking.estimatedValue ? <span className="tabular-nums">{formatPrice(booking.estimatedValue)}</span> : null}
        </span>
      </button>
    </li>
  )
}

export function BookingsPage() {
  useSeo('Заявки · Админ-панель')
  const { refreshCounters } = useShell()
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status: BookingStatus | 'all' = isBookingStatus(statusParam) ? statusParam : 'all'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const query = params.get('q') ?? ''
  const openId = Number(params.get('id')) || null
  const [search, setSearch] = useState(query)

  const update = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  // Debounce typing into the URL so every keystroke does not hit the API.
  useEffect(() => {
    if (search.trim() === query) return
    const timer = window.setTimeout(() => update({ q: search.trim() || null, page: null }), 300)
    return () => window.clearTimeout(timer)
  }, [search, query, update])

  const apiParams = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (status !== 'all') apiParams.set('status', status)
  if (query) apiParams.set('q', query)
  const { data, error, loading, reload } = useAdminQuery<BookingList>(`/admin/bookings?${apiParams}`)

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  const from = data && data.total > 0 ? (page - 1) * PAGE_SIZE + 1 : 0
  const to = data ? Math.min(page * PAGE_SIZE, data.total) : 0
  const open = (id: number) => update({ id: String(id) })

  return (
    <>
      <PageHeader
        title="Заявки"
        description={data ? `${data.counts.all} ${plural(data.counts.all, ['заявка', 'заявки', 'заявок'])} в базе` : 'Загрузка…'}
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          label="Статус заявки"
          value={status}
          onChange={(value) => update({ status: value === 'all' ? null : value, page: null })}
          options={[
            { value: 'all', label: 'Все', count: data?.counts.all },
            ...BOOKING_STATUSES.map((item) => ({ value: item, label: BOOKING_STATUS_LABELS[item], count: data?.counts[item] })),
          ]}
        />
        <label className="relative block lg:w-72">
          <span className="sr-only">Поиск по заявкам</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Имя, телефон, email или номер"
            className="h-10 w-full rounded-lg border border-line bg-white/70 pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted focus:border-ocean"
          />
        </label>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && <LoadingBlock rows={8} />}

      {data && data.items.length === 0 && (
        <EmptyState icon={<Inbox className="h-8 w-8" strokeWidth={1.25} />} title="Заявок не найдено">
          {query ? 'Попробуйте изменить запрос или сбросить фильтр.' : 'Новые заявки с сайта появятся здесь.'}
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <div className="hidden overflow-hidden rounded-2xl border border-line bg-white/70 lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th scope="col" className="py-3 pl-5 pr-3 font-medium">Номер</th>
                  <th scope="col" className="px-3 py-3 font-medium">Клиент</th>
                  <th scope="col" className="px-3 py-3 font-medium">Направление</th>
                  <th scope="col" className="px-3 py-3 font-medium">Поездка</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Сумма</th>
                  <th scope="col" className="py-3 pl-3 pr-5 font-medium">Статус</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((booking) => (
                  <BookingRow key={booking.id} booking={booking} onOpen={() => open(booking.id)} />
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 lg:hidden">
            {data.items.map((booking) => (
              <BookingCard key={booking.id} booking={booking} onOpen={() => open(booking.id)} />
            ))}
          </ul>

          <div className="mt-5 flex items-center justify-between text-sm text-muted">
            <span className="tabular-nums">
              {from}–{to} из {data.total}
            </span>
            {pages > 1 && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => update({ page: String(page - 1) })}
                  aria-label="Предыдущая страница"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-paper-2 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  disabled={page >= pages}
                  onClick={() => update({ page: String(page + 1) })}
                  aria-label="Следующая страница"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-paper-2 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <BookingDrawer
        id={openId}
        onClose={() => update({ id: null })}
        onChanged={() => {
          reload()
          refreshCounters()
        }}
      />
    </>
  )
}
