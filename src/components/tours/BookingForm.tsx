import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, Check } from 'lucide-react'
import { regions } from '../../data/destinations'
import { useTourList } from '../../hooks/useTours'
import { API_ENABLED, ApiError, apiRequest } from '../../lib/api'
import { todayISO } from '../../lib/format'
import { EASE_OUT_EXPO } from '../../lib/motion'
import { CUSTOM_ROUTE, CUSTOM_ROUTE_LABEL, destinationLabel } from '../../lib/tours'
import { hasErrors, validateBooking, type BookingErrors, type BookingValues } from '../../lib/validation'
import type { BookingCreated, BookingRequest } from '../../types/api'
import { Button } from '../ui/Button'
import { InputField, SelectField, TextareaField } from '../ui/Field'

interface BookingFormProps {
  /** Tour slug to pre-select (used on tour pages and /booking?tour=…). */
  defaultDestination?: string
  id?: string
}

const ALL_TOUCHED: Record<keyof BookingValues, boolean> = {
  name: true,
  phone: true,
  email: true,
  destination: true,
  date: true,
  travellers: true,
  comment: true,
}

function initialValues(destination: string): BookingValues {
  return { name: '', phone: '', email: '', destination, date: '', travellers: '2', comment: '' }
}

type Status = 'idle' | 'submitting' | 'success'

interface Confirmation {
  reference: string | null
  destination: string
  phone: string
}

export function BookingForm({ defaultDestination = '', id = 'booking-form' }: BookingFormProps) {
  const tours = useTourList()
  const [values, setValues] = useState<BookingValues>(() => initialValues(defaultDestination))
  const [errors, setErrors] = useState<BookingErrors>({})
  const [touched, setTouched] = useState<Partial<Record<keyof BookingValues, boolean>>>({})
  const [status, setStatus] = useState<Status>('idle')
  const [formError, setFormError] = useState('')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  const field = (key: keyof BookingValues) => ({
    name: key,
    value: values[key],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const next = { ...values, [key]: event.target.value }
      setValues(next)
      if (touched[key]) setErrors(validateBooking(next))
    },
    onBlur: () => {
      setTouched((prev) => ({ ...prev, [key]: true }))
      setErrors(validateBooking(values))
    },
    error: touched[key] ? errors[key] : undefined,
  })

  const focusField = (form: HTMLFormElement, fieldErrors: BookingErrors) => {
    const first = Object.keys(fieldErrors)[0]
    if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const nextErrors = validateBooking(values)
    setErrors(nextErrors)
    setTouched(ALL_TOUCHED)
    setFormError('')
    if (hasErrors(nextErrors)) {
      focusField(form, nextErrors)
      return
    }

    setStatus('submitting')
    const label = destinationLabel(values.destination, tours)

    if (!API_ENABLED) {
      // Static demo without a server: nothing is stored, and the confirmation says so.
      window.setTimeout(() => {
        setConfirmation({ reference: null, destination: label, phone: values.phone })
        setStatus('success')
      }, 700)
      return
    }

    try {
      const payload: BookingRequest = { ...values, travellers: Number(values.travellers) }
      const created = await apiRequest<BookingCreated>('/bookings', { method: 'POST', body: payload })
      setConfirmation({ reference: created.reference, destination: created.destination, phone: values.phone })
      setStatus('success')
    } catch (error) {
      setStatus('idle')
      if (error instanceof ApiError && error.fields) {
        setErrors(error.fields)
        focusField(form, error.fields)
      } else {
        setFormError(error instanceof Error ? error.message : 'Не удалось отправить заявку.')
      }
    }
  }

  const resetForm = () => {
    setValues(initialValues(defaultDestination))
    setErrors({})
    setTouched({})
    setFormError('')
    setConfirmation(null)
    setStatus('idle')
  }

  return (
    <div id={id} className="relative scroll-mt-28">
      <AnimatePresence mode="wait" initial={false}>
        {status === 'success' && confirmation ? (
          <motion.div
            key="success"
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="flex flex-col items-start border border-line bg-paper p-8 sm:p-12"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ocean text-paper">
              <motion.span
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}
              >
                <Check className="h-7 w-7" strokeWidth={2.25} aria-hidden="true" />
              </motion.span>
            </span>
            <h3 className="text-display-md mt-8">Спасибо!</h3>
            <p className="mt-4 max-w-md text-lg text-ink-2">
              Ваша заявка отправлена. Специалист PLAN свяжется с вами в ближайшее время.
            </p>
            <dl className="mt-8 grid w-full gap-4 border-t border-line pt-6 text-sm sm:grid-cols-3">
              {confirmation.reference && (
                <div>
                  <dt className="eyebrow text-muted">Номер заявки</dt>
                  <dd className="mt-1 font-display font-semibold">{confirmation.reference}</dd>
                </div>
              )}
              <div>
                <dt className="eyebrow text-muted">Направление</dt>
                <dd className="mt-1 font-medium">{confirmation.destination}</dd>
              </div>
              <div>
                <dt className="eyebrow text-muted">Свяжемся по</dt>
                <dd className="mt-1 font-medium">{confirmation.phone}</dd>
              </div>
            </dl>
            {!confirmation.reference && (
              <p className="mt-6 text-xs text-muted">
                Демо-версия сайта без сервера: заявка не сохраняется. Чтобы заявки попадали в базу данных,
                запустите проект вместе с API.
              </p>
            )}
            <Button variant="outline" size="sm" onClick={resetForm} className="mt-8">
              Отправить ещё одну заявку
            </Button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            noValidate
            onSubmit={handleSubmit}
            aria-label="Заявка на бронирование"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4 }}
            className="border border-line bg-paper p-6 sm:p-10"
          >
            <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
              <InputField id={`${id}-name`} label="Имя" type="text" autoComplete="given-name" placeholder="Как к вам обращаться" {...field('name')} />
              <InputField id={`${id}-phone`} label="Телефон" type="tel" autoComplete="tel" inputMode="tel" placeholder="+7 900 000-00-00" {...field('phone')} />
              <InputField id={`${id}-email`} label="Email" type="email" autoComplete="email" placeholder="you@example.com" {...field('email')} />
              <SelectField id={`${id}-destination`} label="Направление" {...field('destination')}>
                <option value="">Выберите направление</option>
                {regions.map((region) => {
                  const regionTours = tours.filter((tour) => tour.region === region.id)
                  if (regionTours.length === 0) return null
                  return (
                    <optgroup key={region.id} label={region.name}>
                      {regionTours.map((tour) => (
                        <option key={tour.id} value={tour.slug}>
                          {tour.title} · {tour.country}
                        </option>
                      ))}
                    </optgroup>
                  )
                })}
                <option value={CUSTOM_ROUTE}>{CUSTOM_ROUTE_LABEL}</option>
              </SelectField>
              <InputField id={`${id}-date`} label="Дата" type="date" min={todayISO()} {...field('date')} />
              <InputField
                id={`${id}-travellers`}
                label="Количество путешественников"
                type="number"
                min={1}
                max={20}
                inputMode="numeric"
                {...field('travellers')}
              />
              <TextareaField
                id={`${id}-comment`}
                label="Комментарий"
                placeholder="Пожелания по отелю, датам, бюджету — всё, что поможет нам подобрать лучший вариант"
                wrapperClassName="sm:col-span-2"
                hint="Необязательно"
                {...field('comment')}
              />
            </div>

            {formError && (
              <p role="alert" className="mt-8 flex items-start gap-3 border border-[#c0392b]/30 bg-[#c0392b]/5 p-4 text-sm text-[#a5281b]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                {formError}
              </p>
            )}

            <div className="mt-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <Button type="submit" variant="ocean" size="lg" arrow="right" disabled={status === 'submitting'}>
                {status === 'submitting' ? 'Отправляем…' : 'Отправить заявку'}
              </Button>
              <p className="max-w-xs text-xs text-muted">
                Нажимая кнопку, вы соглашаетесь с{' '}
                <Link to="/privacy" className="link-underline text-ink">
                  политикой конфиденциальности
                </Link>
                .
              </p>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
