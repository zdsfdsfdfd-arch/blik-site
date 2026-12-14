import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, Check, PenLine, Star } from 'lucide-react'
import { ApiError, apiRequest } from '../../lib/api'
import { EASE_OUT_EXPO } from '../../lib/motion'
import { hasErrors, validateReview, type ReviewErrors, type ReviewValues } from '../../lib/validation'
import type { ReviewCreated, ReviewRequest } from '../../types/api'
import { Button } from '../ui/Button'
import { InputField, TextareaField } from '../ui/Field'

interface ReviewFormProps {
  tourSlug: string
  tourTitle: string
}

const EMPTY: ReviewValues = { name: '', city: '', rating: '', text: '' }
const RATING_LABELS = ['Плохо', 'Так себе', 'Нормально', 'Хорошо', 'Отлично']

type Status = 'closed' | 'open' | 'submitting' | 'sent'

/** Lets a traveller leave a review; it is published after an admin approves it. */
export function ReviewForm({ tourSlug, tourTitle }: ReviewFormProps) {
  const [status, setStatus] = useState<Status>('closed')
  const [values, setValues] = useState<ReviewValues>(EMPTY)
  const [errors, setErrors] = useState<ReviewErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState('')
  const [hovered, setHovered] = useState(0)

  const update = (key: keyof ReviewValues, value: string) => {
    const next = { ...values, [key]: value }
    setValues(next)
    if (submitted) setErrors(validateReview(next))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors = validateReview(values)
    setErrors(nextErrors)
    setSubmitted(true)
    setFormError('')
    if (hasErrors(nextErrors)) return

    setStatus('submitting')
    try {
      const payload: ReviewRequest = { ...values, rating: Number(values.rating) }
      await apiRequest<ReviewCreated>(`/tours/${encodeURIComponent(tourSlug)}/reviews`, { method: 'POST', body: payload })
      setStatus('sent')
      setValues(EMPTY)
    } catch (error) {
      setStatus('open')
      if (error instanceof ApiError && error.fields) setErrors(error.fields)
      else setFormError(error instanceof Error ? error.message : 'Не удалось отправить отзыв.')
    }
  }

  const rating = Number(values.rating)
  const shown = hovered || rating

  return (
    <div className="mt-8">
      <AnimatePresence mode="wait" initial={false}>
        {status === 'closed' && (
          <motion.div key="closed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Button variant="outline" size="sm" onClick={() => setStatus('open')}>
              <span className="inline-flex items-center gap-2">
                <PenLine className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Оставить отзыв
              </span>
            </Button>
          </motion.div>
        )}

        {status === 'sent' && (
          <motion.div
            key="sent"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="flex items-start gap-4 border border-line bg-paper p-6"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ocean text-paper">
              <Check className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <div>
              <p className="font-display font-semibold">Спасибо за отзыв!</p>
              <p className="mt-1 text-sm text-ink-2">Он появится на странице после проверки модератором.</p>
            </div>
          </motion.div>
        )}

        {(status === 'open' || status === 'submitting') && (
          <motion.form
            key="form"
            noValidate
            onSubmit={handleSubmit}
            aria-label={`Отзыв о туре ${tourTitle}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="border border-line bg-paper p-6 sm:p-8"
          >
            <fieldset>
              <legend className="eyebrow text-muted">Ваша оценка</legend>
              <div className="mt-3 flex flex-wrap items-center gap-4" onMouseLeave={() => setHovered(0)}>
                <div className="flex gap-1">
                  {RATING_LABELS.map((label, index) => {
                    const value = index + 1
                    return (
                      <label key={label} className="cursor-pointer" onMouseEnter={() => setHovered(value)}>
                        <input
                          type="radio"
                          name="rating"
                          value={value}
                          checked={rating === value}
                          onChange={() => update('rating', String(value))}
                          className="peer sr-only"
                        />
                        <span className="sr-only">
                          {value} из 5 — {label}
                        </span>
                        <Star
                          aria-hidden="true"
                          strokeWidth={1.5}
                          className={`h-8 w-8 rounded transition-colors duration-200 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ocean ${
                            value <= shown ? 'fill-sand text-sand' : 'fill-transparent text-line'
                          }`}
                        />
                      </label>
                    )
                  })}
                </div>
                {shown > 0 && <span className="text-sm text-ink-2">{RATING_LABELS[shown - 1]}</span>}
              </div>
              {errors.rating && (
                <p role="alert" className="mt-2 text-sm text-[#c0392b]">
                  {errors.rating}
                </p>
              )}
            </fieldset>

            <div className="mt-7 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              <InputField
                id="review-name"
                name="name"
                label="Имя"
                autoComplete="given-name"
                value={values.name}
                onChange={(event) => update('name', event.target.value)}
                error={errors.name}
              />
              <InputField
                id="review-city"
                name="city"
                label="Город"
                autoComplete="address-level2"
                value={values.city}
                onChange={(event) => update('city', event.target.value)}
                error={errors.city}
              />
              <TextareaField
                id="review-text"
                name="text"
                label="Отзыв"
                placeholder="Что понравилось, что запомнилось, что посоветуете другим путешественникам"
                wrapperClassName="sm:col-span-2"
                value={values.text}
                onChange={(event) => update('text', event.target.value)}
                error={errors.text}
              />
            </div>

            {formError && (
              <p role="alert" className="mt-6 flex items-start gap-3 border border-[#c0392b]/30 bg-[#c0392b]/5 p-4 text-sm text-[#a5281b]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                {formError}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button type="submit" variant="ocean" disabled={status === 'submitting'}>
                {status === 'submitting' ? 'Отправляем…' : 'Отправить отзыв'}
              </Button>
              <button
                type="button"
                onClick={() => setStatus('closed')}
                className="text-sm font-medium text-muted transition-colors hover:text-ink"
              >
                Отмена
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
