import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useSeo } from '../../hooks/useSeo'
import { formatNumber, formatPrice, plural } from '../../lib/format'
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS } from '../../lib/statuses'
import type { AdminStats } from '../../types/api'
import { BarList, DailyBookingsChart } from '../components/charts'
import { PageHeader } from '../components/PageHeader'
import { StatCard } from '../components/StatCard'
import { BookingStatusBadge } from '../components/StatusBadge'
import { ErrorState, LoadingBlock } from '../components/States'
import { formatWhen } from '../format'
import { useAdminAuth } from '../session'
import { useAdminQuery } from '../useAdminQuery'

function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 6) return 'Доброй ночи'
  if (hour < 12) return 'Доброе утро'
  if (hour < 18) return 'Добрый день'
  return 'Добрый вечер'
}

function Card({ title, subtitle, children, action }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white/70 p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function DashboardPage() {
  useSeo('Обзор · Админ-панель')
  const { session } = useAdminAuth()
  const { data: stats, error, reload } = useAdminQuery<AdminStats>('/admin/stats')
  const firstName = session?.admin.name.split(' ')[0] ?? ''

  return (
    <>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description={new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {!stats && !error && <LoadingBlock rows={6} />}

      {stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              label="Новые заявки"
              value={stats.bookings.byStatus.new}
              hint="ждут ответа менеджера"
              to="/admin/bookings?status=new"
            />
            <StatCard
              label="Всего заявок"
              value={formatNumber(stats.bookings.total)}
              hint={`${stats.bookings.byStatus.in_progress} в работе`}
              to="/admin/bookings"
            />
            <StatCard
              label="Подтверждено"
              value={formatPrice(stats.confirmedValue)}
              hint="сумма подтверждённых и завершённых"
            />
            <StatCard
              label="Отзывы на модерации"
              value={stats.reviewsPending}
              hint={`${stats.tours.published} ${plural(stats.tours.published, ['тур', 'тура', 'туров'])} на сайте`}
              to="/admin/reviews"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card
              title="Заявки за 14 дней"
              subtitle={(() => {
                const total = stats.bookingsByDay.reduce((sum, day) => sum + day.count, 0)
                return `${total} ${plural(total, ['заявка', 'заявки', 'заявок'])} · в среднем ${(total / stats.bookingsByDay.length).toFixed(1).replace('.', ',')} в день`
              })()}
            >
              <DailyBookingsChart data={stats.bookingsByDay} />
            </Card>

            <Card title="По статусам" subtitle="все заявки в базе">
              <BarList
                emptyText="Заявок пока нет."
                items={BOOKING_STATUSES.map((status) => ({
                  key: status,
                  label: BOOKING_STATUS_LABELS[status],
                  value: stats.bookings.byStatus[status],
                }))}
              />
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card
              title="Последние заявки"
              action={
                <Link to="/admin/bookings" className="inline-flex items-center gap-1 text-sm font-medium text-ocean hover:text-ocean-2">
                  Все заявки <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              }
            >
              <ul className="-mx-2">
                {stats.recentBookings.map((booking) => (
                  <li key={booking.id}>
                    <Link
                      to={`/admin/bookings?id=${booking.id}`}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-xl px-2 py-3 transition-colors hover:bg-paper-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{booking.name}</span>
                        <span className="block truncate text-xs text-muted">
                          {booking.destination} · {formatWhen(booking.createdAt)}
                        </span>
                      </span>
                      <BookingStatusBadge status={booking.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>

            <Card title="Популярные туры" subtitle="по числу заявок">
              <BarList
                emptyText="Заявок на туры пока нет."
                items={stats.topTours.map((tour) => ({ key: tour.slug, label: tour.title, value: tour.count }))}
              />
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
