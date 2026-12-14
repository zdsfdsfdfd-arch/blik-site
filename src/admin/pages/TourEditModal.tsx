import { useState, type FormEvent } from 'react'
import type { AdminTour, TourUpdate } from '../../types/api'
import { adminApi } from '../api'
import { Dialog } from '../components/Dialog'
import { useAdminToken } from '../session'
import { useShell } from '../shell'

const inputClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-ocean'

interface TourEditModalProps {
  tour: AdminTour | null
  onClose: () => void
  onSaved: () => void
}

function TourForm({ tour, onClose, onSaved }: { tour: AdminTour; onClose: () => void; onSaved: () => void }) {
  const token = useAdminToken()
  const { notify } = useShell()
  const [values, setValues] = useState({
    title: tour.title,
    summary: tour.summary,
    price: String(tour.price),
    days: String(tour.days),
    popularity: String(tour.popularity),
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (key: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const update: TourUpdate = {
      title: values.title,
      summary: values.summary,
      price: Number(values.price),
      days: Number(values.days),
      popularity: Number(values.popularity),
    }
    setSaving(true)
    setError('')
    try {
      await adminApi.updateTour(token, tour.slug, update)
      notify(`Тур «${values.title}» сохранён`)
      onSaved()
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось сохранить')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">Название</span>
        <input required minLength={2} maxLength={80} value={values.title} onChange={set('title')} className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">Краткое описание · на карточке тура</span>
        <textarea required minLength={10} maxLength={300} rows={3} value={values.summary} onChange={set('summary')} className={inputClass} />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">Цена, $</span>
          <input type="number" required min={100} max={100000} value={values.price} onChange={set('price')} className={inputClass} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">Дней</span>
          <input type="number" required min={1} max={60} value={values.days} onChange={set('days')} className={inputClass} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">Позиция</span>
          <input type="number" required min={1} max={999} value={values.popularity} onChange={set('popularity')} className={inputClass} />
        </label>
      </div>
      <p className="text-xs text-muted">Позиция задаёт порядок в сортировке «Популярные»: чем меньше число, тем выше тур.</p>
      {error && (
        <p role="alert" className="rounded-lg bg-[#b23b2a]/10 px-3 py-2 text-sm text-[#8c2a1c]">
          {error}
        </p>
      )}
      <div className="flex gap-2 pt-2">
        <button type="submit" disabled={saving} className="h-10 rounded-lg bg-ink px-5 text-sm font-semibold text-paper transition-colors hover:bg-ocean disabled:opacity-50">
          {saving ? 'Сохраняем…' : 'Сохранить'}
        </button>
        <button type="button" onClick={onClose} className="h-10 rounded-lg border border-line px-5 text-sm font-medium">
          Отмена
        </button>
      </div>
    </form>
  )
}

export function TourEditModal({ tour, onClose, onSaved }: TourEditModalProps) {
  const [shown, setShown] = useState(tour)
  if (tour && tour !== shown) setShown(tour)

  return (
    <Dialog open={tour !== null} onClose={onClose} title="Редактирование тура" description={shown ? `${shown.country} · ${shown.city}` : undefined}>
      {shown && <TourForm key={shown.slug + shown.updatedAt} tour={shown} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}
