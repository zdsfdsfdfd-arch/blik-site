import { useState, type FormEvent } from 'react'
import { CalendarDays, ExternalLink, Mail, Phone, Trash2, Users } from 'lucide-react'
import { formatPrice, plural } from '../../lib/format'
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS } from '../../lib/statuses'
import type { AdminBookingDetails, BookingStatus } from '../../types/api'
import { adminApi } from '../api'
import { Dialog } from '../components/Dialog'
import { BookingStatusBadge } from '../components/StatusBadge'
import { ErrorState, LoadingBlock } from '../components/States'
import { formatTravelDate, formatWhen } from '../format'
import { useAdminToken } from '../session'
import { useShell } from '../shell'
import { useAdminQuery } from '../useAdminQuery'

interface BookingDrawerProps {
  id: number | null
  onClose: () => void
  onChanged: () => void
}

const fieldClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-ocean'

function Editor({ booking, onSaved, onDeleted }: { booking: AdminBookingDetails; onSaved: () => void; onDeleted: () => void }) {
  const token = useAdminToken()
  const { notify } = useShell()
  const [status, setStatus] = useState<BookingStatus>(booking.status)
  const [note, setNote] = useState('')
  const [adminNote, setAdminNote] = useState(booking.adminNote)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const dirty = status !== booking.status || adminNote !== booking.adminNote

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      await adminApi.updateBooking(token, booking.id, {
        status,
        adminNote,
        ...(status !== booking.status && note.trim() ? { note: note.trim() } : {}),
      })
      notify(status !== booking.status ? `Статус: ${BOOKING_STATUS_LABELS[status]}` : 'Заметка сохранена')
      onSaved()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось сохранить', 'error')
      setSaving(false)
    }
  }

  const remove = async () => {
    try {
      await adminApi.deleteBooking(token, booking.id)
      notify(`Заявка ${booking.reference} удалена`)
      onDeleted()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось удалить', 'error')
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-line bg-white/70 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium text-muted">Статус</span>
            <select value={status} onChange={(event) => setStatus(event.target.value as BookingStatus)} className={`${fieldClass} h-10`}>
              {BOOKING_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {BOOKING_STATUS_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          {status !== booking.status && (
            <label className="block text-sm">
              <span className="mb-1.5 block text-xs font-medium text-muted">Комментарий к смене статуса</span>
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Необязательно" className={`${fieldClass} h-10`} />
            </label>
          )}
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block text-xs font-medium text-muted">Заметка менеджера · видна только сотрудникам</span>
          <textarea value={adminNote} onChange={(event) => setAdminNote(event.target.value)} rows={3} maxLength={2000} className={fieldClass} />
        </label>
        <button
          type="submit"
          disabled={!dirty || saving}
          className="h-10 rounded-lg bg-ink px-5 text-sm font-semibold text-paper transition-colors hover:bg-ocean disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? 'Сохраняем…' : 'Сохранить'}
        </button>
      </form>

      <section>
        <h3 className="eyebrow text-muted">Клиент</h3>
        <p className="mt-2 font-display text-lg font-semibold">{booking.name}</p>
        <div className="mt-3 flex flex-col gap-2 text-sm">
          <a href={`tel:${booking.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 hover:text-ocean">
            <Phone className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" /> {booking.phone}
          </a>
          <a href={`mailto:${booking.email}?subject=${encodeURIComponent(`Ваша заявка ${booking.reference}`)}`} className="inline-flex items-center gap-2 break-all hover:text-ocean">
            <Mail className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" /> {booking.email}
          </a>
        </div>
      </section>

      <section>
        <h3 className="eyebrow text-muted">Поездка</h3>
        <p className="mt-2 font-medium">
          {booking.tourSlug ? (
            <a
              href={`${import.meta.env.BASE_URL}tours/${booking.tourSlug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-ocean"
            >
              {booking.destination}
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </a>
          ) : (
            booking.destination
          )}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
            <dt className="sr-only">Дата</dt>
            <dd>{formatTravelDate(booking.travelDate)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
            <dt className="sr-only">Путешественники</dt>
            <dd>
              {booking.travellers} {plural(booking.travellers, ['путешественник', 'путешественника', 'путешественников'])}
            </dd>
          </div>
          {booking.estimatedValue !== null && (
            <div className="col-span-2 text-muted">
              <dt className="inline">Ориентировочно: </dt>
              <dd className="inline font-medium text-ink">от {formatPrice(booking.estimatedValue)}</dd>
            </div>
          )}
        </dl>
        {booking.comment && (
          <blockquote className="mt-4 border-l-2 border-sand pl-4 text-sm text-ink-2">«{booking.comment}»</blockquote>
        )}
      </section>

      <section>
        <h3 className="eyebrow text-muted">История</h3>
        <ol className="mt-4 space-y-4 border-l border-line pl-5">
          {booking.events.map((event) => (
            <li key={event.id} className="relative">
              <span className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full bg-ocean ring-4 ring-paper" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-2">
                <BookingStatusBadge status={event.status} />
                <span className="text-xs text-muted">
                  {formatWhen(event.createdAt)}
                  {event.adminName ? ` · ${event.adminName}` : ''}
                </span>
              </div>
              {event.note && <p className="mt-1.5 text-sm text-ink-2">{event.note}</p>}
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-line pt-6">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Удалить заявку без возможности восстановления?</span>
            <button type="button" onClick={remove} className="h-9 rounded-lg bg-[#a5281b] px-4 font-semibold text-white">
              Удалить
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="h-9 rounded-lg border border-line px-4">
              Отмена
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#a5281b] hover:underline"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Удалить заявку
          </button>
        )}
      </section>
    </div>
  )
}

/** Side panel with one booking: processing controls, contacts, trip details and status history. */
export function BookingDrawer({ id, onClose, onChanged }: BookingDrawerProps) {
  // Keep the last id while the panel animates out, so its content does not vanish mid-slide.
  const [shownId, setShownId] = useState(id)
  if (id !== null && id !== shownId) setShownId(id)

  const { data, error, reload } = useAdminQuery<AdminBookingDetails>(shownId ? `/admin/bookings/${shownId}` : null)
  const booking = data && data.id === shownId ? data : undefined

  return (
    <Dialog
      variant="drawer"
      open={id !== null}
      onClose={onClose}
      title={booking ? `Заявка ${booking.reference}` : 'Заявка'}
      description={
        booking && (
          <span className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.status} />
            <span>создана {formatWhen(booking.createdAt)}</span>
          </span>
        )
      }
    >
      {error && <ErrorState message={error} onRetry={reload} />}
      {!booking && !error && <LoadingBlock rows={5} />}
      {booking && (
        <Editor
          key={`${booking.id}-${booking.updatedAt}`}
          booking={booking}
          onSaved={() => {
            reload()
            onChanged()
          }}
          onDeleted={() => {
            onClose()
            onChanged()
          }}
        />
      )}
    </Dialog>
  )
}
