const dateTime = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const dateOnly = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })

function isSameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

/** "сегодня, 14:05", "вчера, 09:30" or "12 дек., 18:20". */
export function formatWhen(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (isSameDay(date, now)) return `сегодня, ${time.format(date)}`
  if (isSameDay(date, yesterday)) return `вчера, ${time.format(date)}`
  return dateTime.format(date)
}

/** A YYYY-MM-DD travel date as "1 мая 2027 г.". */
export function formatTravelDate(isoDate: string): string {
  return dateOnly.format(new Date(`${isoDate}T12:00:00`))
}

export function formatShortDate(isoDate: string): string {
  return shortDate.format(new Date(`${isoDate}T12:00:00`)).replace('.', '')
}
