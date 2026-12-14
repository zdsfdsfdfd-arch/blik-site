import { useState } from 'react'
import { ExternalLink, Pencil, Star } from 'lucide-react'
import { SmartImage } from '../../components/ui/SmartImage'
import { useSeo } from '../../hooks/useSeo'
import { invalidateTours } from '../../hooks/useTours'
import { formatDays, formatPrice } from '../../lib/format'
import type { AdminTour } from '../../types/api'
import { adminApi } from '../api'
import { PageHeader } from '../components/PageHeader'
import { ErrorState, LoadingBlock } from '../components/States'
import { useAdminToken } from '../session'
import { useShell } from '../shell'
import { useAdminQuery } from '../useAdminQuery'
import { TourEditModal } from './TourEditModal'

function PublishSwitch({ tour, onToggle, busy }: { tour: AdminTour; onToggle: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={tour.isPublished}
      aria-label={`${tour.title}: ${tour.isPublished ? 'опубликован' : 'скрыт'}`}
      onClick={onToggle}
      disabled={busy}
      className="inline-flex items-center gap-2 text-xs font-medium disabled:opacity-50"
    >
      <span className={`relative block h-5 w-9 shrink-0 rounded-full transition-colors ${tour.isPublished ? 'bg-ocean' : 'bg-line'}`}>
        <span
          className={`absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${tour.isPublished ? 'translate-x-[1.125rem]' : 'translate-x-0.5'}`}
        />
      </span>
      <span className={tour.isPublished ? 'text-ink' : 'text-muted'}>{tour.isPublished ? 'На сайте' : 'Скрыт'}</span>
    </button>
  )
}

export function ToursPage() {
  useSeo('Туры · Админ-панель')
  const token = useAdminToken()
  const { notify } = useShell()
  const { data, error, reload } = useAdminQuery<{ tours: AdminTour[] }>('/admin/tours')
  const [editing, setEditing] = useState<AdminTour | null>(null)
  const [busySlug, setBusySlug] = useState<string | null>(null)

  const changed = () => {
    reload()
    invalidateTours()
  }

  const togglePublished = async (tour: AdminTour) => {
    setBusySlug(tour.slug)
    try {
      await adminApi.updateTour(token, tour.slug, { isPublished: !tour.isPublished })
      notify(tour.isPublished ? `«${tour.title}» скрыт с сайта` : `«${tour.title}» снова на сайте`)
      changed()
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : 'Не удалось изменить', 'error')
    } finally {
      setBusySlug(null)
    }
  }

  const published = data?.tours.filter((tour) => tour.isPublished).length ?? 0

  return (
    <>
      <PageHeader
        title="Туры"
        description={data ? `${published} из ${data.tours.length} опубликовано · изменения сразу видны на сайте` : 'Загрузка…'}
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && <LoadingBlock rows={8} />}

      {data && (
        <ul className="grid gap-3 xl:grid-cols-2">
          {data.tours.map((tour) => (
            <li
              key={tour.slug}
              className={`flex min-w-0 gap-4 rounded-2xl border border-line bg-white/70 p-3 transition-opacity sm:p-4 ${tour.isPublished ? '' : 'opacity-70'}`}
            >
              <SmartImage
                photo={tour.photo}
                alt={tour.alt}
                fallbackKeywords={tour.keyword}
                className="h-24 w-24 shrink-0 rounded-xl sm:h-28 sm:w-32"
                sizes="128px"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display font-semibold">{tour.title}</p>
                    <p className="truncate text-xs text-muted">
                      {tour.country} · {formatDays(tour.days)} · позиция {tour.popularity}
                    </p>
                  </div>
                  <p className="shrink-0 font-display font-semibold tabular-nums">{formatPrice(tour.price)}</p>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-sand text-sand" strokeWidth={1.5} aria-hidden="true" />
                    {tour.rating.toFixed(1)} ({tour.reviewsCount})
                  </span>
                  <span>
                    заявок: <span className="text-ink tabular-nums">{tour.bookingsCount}</span>
                  </span>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                  <PublishSwitch tour={tour} busy={busySlug === tour.slug} onToggle={() => togglePublished(tour)} />
                  <div className="flex gap-1">
                    {tour.isPublished && (
                      <a
                        href={`${import.meta.env.BASE_URL}tours/${tour.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Открыть «${tour.title}» на сайте`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper-2 hover:text-ink"
                      >
                        <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(tour)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium transition-colors hover:bg-paper-2"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Изменить
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <TourEditModal tour={editing} onClose={() => setEditing(null)} onSaved={changed} />
    </>
  )
}
