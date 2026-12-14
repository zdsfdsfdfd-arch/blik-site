import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, ExternalLink, MessageSquareText, Star, Trash2, X } from 'lucide-react'
import { useSeo } from '../../hooks/useSeo'
import { invalidateTours } from '../../hooks/useTours'
import { REVIEW_STATUSES, REVIEW_STATUS_LABELS, isReviewStatus } from '../../lib/statuses'
import type { AdminReview, ReviewList, ReviewStatus } from '../../types/api'
import { adminApi } from '../api'
import { PageHeader } from '../components/PageHeader'
import { Segmented } from '../components/Segmented'
import { ReviewStatusBadge } from '../components/StatusBadge'
import { EmptyState, ErrorState, LoadingBlock } from '../components/States'
import { formatWhen } from '../format'
import { useAdminToken } from '../session'
import { useShell } from '../shell'
import { useAdminQuery } from '../useAdminQuery'

function Stars({ value }: { value: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`Оценка ${value} из 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          aria-hidden="true"
          strokeWidth={1.5}
          className={`h-3.5 w-3.5 ${index < value ? 'fill-sand text-sand' : 'fill-transparent text-line'}`}
        />
      ))}
    </span>
  )
}

const actionClass =
  'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors disabled:opacity-50'

export function ReviewsPage() {
  useSeo('Отзывы · Админ-панель')
  const token = useAdminToken()
  const { notify, refreshCounters } = useShell()
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status: ReviewStatus | 'all' = statusParam === 'all' ? 'all' : isReviewStatus(statusParam) ? statusParam : 'pending'
  const { data, error, loading, reload } = useAdminQuery<ReviewList>(
    `/admin/reviews${status === 'all' ? '' : `?status=${status}`}`,
  )
  const [busyId, setBusyId] = useState<number | null>(null)

  const run = async (review: AdminReview, action: () => Promise<unknown>, message: string) => {
    setBusyId(review.id)
    try {
      await action()
      notify(message)
      reload()
      refreshCounters()
      invalidateTours()
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : 'Не удалось выполнить действие', 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Отзывы"
        description="Отзывы с сайта публикуются только после проверки; одобренный отзыв сразу пересчитывает рейтинг тура"
      />

      <div className="mb-5">
        <Segmented
          label="Статус отзыва"
          value={status}
          onChange={(value) => setParams(value === 'pending' ? {} : { status: value }, { replace: true })}
          options={[
            ...REVIEW_STATUSES.map((item) => ({ value: item, label: REVIEW_STATUS_LABELS[item], count: data?.counts[item] })),
            { value: 'all' as const, label: 'Все', count: data?.counts.all },
          ]}
        />
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && <LoadingBlock rows={5} />}

      {data && data.items.length === 0 && (
        <EmptyState icon={<MessageSquareText className="h-8 w-8" strokeWidth={1.25} />} title="Здесь пусто">
          {status === 'pending' ? 'Все отзывы проверены. Новые появятся, когда путешественники оставят их на страницах туров.' : 'Нет отзывов с таким статусом.'}
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <ul className={`grid gap-3 transition-opacity xl:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
          {data.items.map((review) => (
            <li key={review.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white/70 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <a
                    href={`${import.meta.env.BASE_URL}tours/${review.tourSlug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-ocean hover:underline"
                  >
                    {review.tourTitle}
                    <ExternalLink className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  </a>
                  <p className="mt-1 font-medium">
                    {review.name} <span className="font-normal text-muted">· {review.city}</span>
                  </p>
                </div>
                <ReviewStatusBadge status={review.status} />
              </div>
              <div className="mt-2 flex items-center gap-3 text-xs text-muted">
                <Stars value={review.rating} />
                <span>{formatWhen(review.createdAt)}</span>
                <span>{review.source === 'site' ? 'с сайта' : 'из архива'}</span>
              </div>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-2">{review.text}</p>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                {review.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => run(review, () => adminApi.moderateReview(token, review.id, 'approved'), 'Отзыв опубликован')}
                    className={`${actionClass} bg-ink text-paper hover:bg-ocean`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    Опубликовать
                  </button>
                )}
                {review.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => run(review, () => adminApi.moderateReview(token, review.id, 'rejected'), 'Отзыв отклонён')}
                    className={`${actionClass} border border-line hover:bg-paper-2`}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    {review.status === 'approved' ? 'Снять с публикации' : 'Отклонить'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === review.id}
                  onClick={() => {
                    if (window.confirm(`Удалить отзыв ${review.name} без возможности восстановления?`))
                      run(review, () => adminApi.deleteReview(token, review.id), 'Отзыв удалён')
                  }}
                  className={`${actionClass} ml-auto text-[#a5281b] hover:bg-[#b23b2a]/10`}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
