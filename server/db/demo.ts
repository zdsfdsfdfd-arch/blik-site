/**
 * Demonstration activity for a fresh database: bookings in every status and reviews
 * waiting for moderation, so the admin panel has something to show from the first run.
 * All people and contacts are fictional; emails use the reserved example.com domain.
 */
import type { BookingStatus } from '../../src/types/api'
import type { DB } from './connection'

interface DemoBooking {
  tour: string | null
  name: string
  phone: string
  email: string
  travellers: number
  createdDaysAgo: number
  travelInDays: number
  status: BookingStatus
  comment: string
  history?: { status: BookingStatus; note: string }[]
}

const DEMO_BOOKINGS: DemoBooking[] = [
  { tour: 'bali-experience', name: 'Ирина Смирнова', phone: '+7 916 204-18-33', email: 'irina.smirnova@example.com', travellers: 2, createdDaysAgo: 0, travelInDays: 64, status: 'new', comment: 'Хотим виллу с бассейном в Убуде, вылет из Москвы.' },
  { tour: 'tokyo-discovery', name: 'Олег Петров', phone: '+7 903 551-02-71', email: 'oleg.petrov@example.com', travellers: 3, createdDaysAgo: 0, travelInDays: 120, status: 'new', comment: 'Едем с сыном 14 лет, интересует аниме-квартал и TeamLab.' },
  { tour: null, name: 'Камила Юсупова', phone: '+998 90 123-45-67', email: 'kamila.yusupova@example.com', travellers: 2, createdDaysAgo: 1, travelInDays: 45, status: 'new', comment: 'Медовый месяц: море, тишина, бюджет до $5 000 на двоих.' },
  { tour: 'dubai-premium', name: 'Артур Ким', phone: '+7 701 778-90-12', email: 'artur.kim@example.com', travellers: 4, createdDaysAgo: 2, travelInDays: 30, status: 'in_progress', comment: 'Семья с двумя детьми, нужен отель с аквапарком.', history: [{ status: 'in_progress', note: 'Подбираем отель на Пальме с детским клубом.' }] },
  { tour: 'santorini-escape', name: 'Анастасия Белова', phone: '+7 921 330-44-19', email: 'a.belova@example.com', travellers: 2, createdDaysAgo: 3, travelInDays: 150, status: 'confirmed', comment: 'Годовщина свадьбы, хотим номер с видом на кальдеру.', history: [{ status: 'in_progress', note: 'Отправили два варианта отелей.' }, { status: 'confirmed', note: 'Выбран Caldera Suites, предоплата получена.' }] },
  { tour: 'swiss-alps', name: 'Денис Волков', phone: '+7 912 600-11-80', email: 'denis.volkov@example.com', travellers: 2, createdDaysAgo: 4, travelInDays: 75, status: 'in_progress', comment: 'Интересует зимний вариант с лыжами в Церматте.', history: [{ status: 'in_progress', note: 'Уточняем даты ски-пасса.' }] },
  { tour: 'paris-weekend', name: 'Мария Орлова', phone: '+7 985 410-25-36', email: 'maria.orlova@example.com', travellers: 2, createdDaysAgo: 5, travelInDays: 21, status: 'confirmed', comment: '', history: [{ status: 'in_progress', note: '' }, { status: 'confirmed', note: 'Билеты в Лувр на 10:00.' }] },
  { tour: 'maldives-escape', name: 'Никита Лебедев', phone: '+7 926 712-08-44', email: 'nikita.lebedev@example.com', travellers: 2, createdDaysAgo: 6, travelInDays: 90, status: 'cancelled', comment: 'Рассматриваем январь.', history: [{ status: 'in_progress', note: '' }, { status: 'cancelled', note: 'Клиент перенёс поездку на следующий год.' }] },
  { tour: 'iceland-ring-road', name: 'Елена Соколова', phone: '+7 911 845-63-02', email: 'elena.sokolova@example.com', travellers: 1, createdDaysAgo: 7, travelInDays: 200, status: 'new', comment: 'Путешествую одна, хочу присоединиться к группе.' },
  { tour: 'cape-town-and-safari', name: 'Тимур Абдуллаев', phone: '+7 917 290-37-55', email: 'timur.abdullaev@example.com', travellers: 2, createdDaysAgo: 8, travelInDays: 110, status: 'confirmed', comment: 'Мечтаем увидеть большую пятёрку.', history: [{ status: 'in_progress', note: 'Согласовываем лодж.' }, { status: 'confirmed', note: '' }] },
  { tour: 'kyoto-traditions', name: 'Светлана Морозова', phone: '+7 963 118-72-90', email: 'svetlana.morozova@example.com', travellers: 2, createdDaysAgo: 10, travelInDays: 130, status: 'in_progress', comment: 'Хотим попасть на сезон клёнов.', history: [{ status: 'in_progress', note: 'Проверяем свободные рёканы на ноябрь.' }] },
  { tour: 'bangkok-and-phuket', name: 'Павел Новиков', phone: '+7 950 664-21-17', email: 'pavel.novikov@example.com', travellers: 4, createdDaysAgo: 11, travelInDays: 40, status: 'completed', comment: '', history: [{ status: 'in_progress', note: '' }, { status: 'confirmed', note: 'Оплачено полностью.' }, { status: 'completed', note: 'Туристы вернулись, отзыв получен.' }] },
  { tour: 'bali-experience', name: 'Алия Нурланова', phone: '+7 777 301-56-48', email: 'aliya.nurlanova@example.com', travellers: 3, createdDaysAgo: 12, travelInDays: 80, status: 'new', comment: 'Нужен трансфер из аэропорта в ночное время.' },
  { tour: 'new-york-city', name: 'Глеб Фёдоров', phone: '+7 999 520-83-61', email: 'gleb.fedorov@example.com', travellers: 2, createdDaysAgo: 13, travelInDays: 160, status: 'in_progress', comment: 'Нужна помощь с визой США.', history: [{ status: 'in_progress', note: 'Записали на собеседование в визовый центр.' }] },
]

const DEMO_REVIEWS = [
  { tour: 'bali-experience', name: 'Кристина', city: 'Екатеринбург', rating: 5, text: 'Вернулись неделю назад и до сих пор под впечатлением. Вилла в джунглях именно такая, как на фото, а поездка на Нуса-Пениду — лучший день отпуска.', hoursAgo: 5 },
  { tour: 'dubai-premium', name: 'Руслан', city: 'Казань', rating: 4, text: 'Отличный отель и сафари. Немного не хватило свободного времени в Абу-Даби, но в целом всё организовано чётко.', hoursAgo: 26 },
  { tour: 'swiss-alps', name: 'Ольга', city: 'Новосибирск', rating: 5, text: 'Панорамные поезда — это отдельное путешествие. Гид Мартин рассказывал так, что дети не отрывались от окна.', hoursAgo: 50 },
]

function isoDaysFromNow(days: number, hour = 10): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  date.setUTCHours(hour, 0, 0, 0)
  return date.toISOString()
}

export function seedDemoActivity(db: DB): { bookings: number; reviews: number } {
  const tourId = db.prepare('SELECT id, title, country FROM tours WHERE slug = ?')
  const adminId = (db.prepare('SELECT id FROM admins ORDER BY id LIMIT 1').get() as { id: number } | undefined)?.id ?? null
  const insertBooking = db.prepare(
    `INSERT INTO bookings (tour_id, destination_label, customer_name, phone, email, travel_date, travellers, comment, status, created_at)
     VALUES (@tourId, @destination, @name, @phone, @email, @travelDate, @travellers, @comment, @status, @createdAt)`,
  )
  const insertEvent = db.prepare(
    'INSERT INTO booking_events (booking_id, status, note, admin_id, created_at) VALUES (?, ?, ?, ?, ?)',
  )
  const insertReview = db.prepare(
    `INSERT INTO tour_reviews (tour_id, author_name, author_city, rating, text, source, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'site', 'pending', ?)`,
  )

  db.transaction(() => {
    DEMO_BOOKINGS.forEach((booking, index) => {
      const tour = booking.tour
        ? (tourId.get(booking.tour) as { id: string; title: string; country: string } | undefined)
        : undefined
      // Spread bookings across the working day so the list does not look generated.
      const createdAt = isoDaysFromNow(-booking.createdDaysAgo, 7 + ((index * 5) % 11))
      const { lastInsertRowid } = insertBooking.run({
        tourId: tour?.id ?? null,
        destination: tour ? `${tour.title} · ${tour.country}` : 'Индивидуальный маршрут',
        name: booking.name,
        phone: booking.phone,
        email: booking.email,
        travelDate: isoDaysFromNow(booking.travelInDays).slice(0, 10),
        travellers: booking.travellers,
        comment: booking.comment,
        status: booking.status,
        createdAt,
      })
      const id = Number(lastInsertRowid)
      insertEvent.run(id, 'new', 'Заявка отправлена с сайта', null, createdAt)
      booking.history?.forEach((step, stepIndex) => {
        const changedAt = new Date(new Date(createdAt).getTime() + (stepIndex + 1) * 3 * 3_600_000).toISOString()
        insertEvent.run(id, step.status, step.note, adminId, changedAt)
      })
    })

    for (const review of DEMO_REVIEWS) {
      const tour = tourId.get(review.tour) as { id: string } | undefined
      if (!tour) continue
      const createdAt = new Date(Date.now() - review.hoursAgo * 3_600_000).toISOString()
      insertReview.run(tour.id, review.name, review.city, review.rating, review.text, createdAt)
    }
  })()

  return { bookings: DEMO_BOOKINGS.length, reviews: DEMO_REVIEWS.length }
}
