# База данных PLAN

Сайт хранит каталог туров, заявки клиентов, отзывы и учётные записи сотрудников в реляционной базе **SQLite**. Сервер работает с ней через драйвер `better-sqlite3`, все запросы написаны на SQL вручную и выполняются как подготовленные выражения с параметрами.

Почему SQLite: база — это один файл, отдельный сервер СУБД не нужен, проект запускается одной командой. При этом SQLite поддерживает транзакции, внешние ключи, ограничения `CHECK`, представления и триггеры, то есть всё, что нужно, чтобы показать полноценную реляционную модель.

Файл базы по умолчанию: `data/plan.sqlite`. Путь меняется переменной `DATABASE_PATH`.

## ER-диаграмма

```mermaid
erDiagram
    regions ||--o{ region_cities : "города"
    regions ||--o{ tours : "туры региона"
    tours ||--o{ tour_types : "типы отдыха"
    tours ||--o{ tour_seasons : "сезон"
    tours ||--o{ tour_highlights : "главное"
    tours ||--o{ tour_inclusions : "входит / не входит"
    tours ||--o{ tour_photos : "галерея"
    tours ||--o{ itinerary_days : "маршрут по дням"
    tours ||--o{ tour_reviews : "отзывы"
    tours |o--o{ bookings : "заявки"
    bookings ||--o{ booking_events : "история статусов"
    admins ||--o{ sessions : "сессии входа"
    admins |o--o{ booking_events : "меняет статус"
    admins |o--o{ tour_reviews : "модерирует"

    regions {
        TEXT id PK "europe, asia, ..."
        TEXT name
        TEXT tagline
        TEXT photo
        INTEGER sort_order
    }
    region_cities {
        TEXT region_id PK, FK
        INTEGER position PK
        TEXT name
    }
    tours {
        TEXT id PK
        TEXT slug UK
        TEXT title
        TEXT country
        TEXT city
        TEXT region_id FK
        INTEGER days "1..60"
        INTEGER price "> 0, USD"
        REAL base_rating "0..5"
        INTEGER base_reviews_count
        INTEGER popularity
        TEXT summary
        TEXT description
        TEXT hotel_name
        INTEGER hotel_stars "1..5"
        TEXT meals
        INTEGER is_published "0 / 1"
        TEXT created_at
        TEXT updated_at
    }
    tour_types {
        TEXT tour_id PK, FK
        TEXT type PK "beach, luxury, ..."
        INTEGER position
    }
    tour_seasons {
        TEXT tour_id PK, FK
        INTEGER month PK "1..12"
    }
    tour_highlights {
        TEXT tour_id PK, FK
        INTEGER position PK
        TEXT text
    }
    tour_inclusions {
        TEXT tour_id PK, FK
        INTEGER is_included PK
        INTEGER position PK
        TEXT text
    }
    tour_photos {
        TEXT tour_id PK, FK
        INTEGER position PK
        TEXT photo
        TEXT alt
    }
    itinerary_days {
        TEXT tour_id PK, FK
        INTEGER day PK
        TEXT title
        TEXT description
    }
    tour_reviews {
        INTEGER id PK
        TEXT tour_id FK
        TEXT author_name
        TEXT author_city
        INTEGER rating "1..5"
        TEXT text
        TEXT source "seed / site"
        TEXT status "pending / approved / rejected"
        TEXT created_at
        TEXT moderated_at
        INTEGER moderated_by FK
    }
    bookings {
        INTEGER id PK
        TEXT reference UK "PLAN-2026-00042"
        TEXT tour_id FK "NULL = индивидуальный маршрут"
        TEXT destination_label
        TEXT customer_name
        TEXT phone
        TEXT email
        TEXT travel_date
        INTEGER travellers "1..20"
        TEXT comment
        TEXT status "new ... cancelled"
        TEXT admin_note
        TEXT created_at
        TEXT updated_at
    }
    booking_events {
        INTEGER id PK
        INTEGER booking_id FK
        TEXT status
        TEXT note
        INTEGER admin_id FK
        TEXT created_at
    }
    admins {
        INTEGER id PK
        TEXT email UK
        TEXT name
        TEXT password_hash "scrypt"
        TEXT created_at
        TEXT last_login_at
    }
    sessions {
        TEXT token_hash PK "SHA-256"
        INTEGER admin_id FK
        TEXT created_at
        TEXT expires_at
    }
```

## Таблицы

| Таблица | Что хранит |
| --- | --- |
| `regions` | Шесть регионов мира, которые показываются в блоке «Куда отправимся?». |
| `region_cities` | Города региона в порядке показа. |
| `tours` | Туры: цена, длительность, отель, питание, описание, признак публикации. |
| `tour_types` | Типы отдыха тура (пляжный, экскурсии и другие). Первый по `position` считается основным. |
| `tour_seasons` | Месяцы, в которые тур проводится. По ним работает фильтр «Дата поездки». |
| `tour_highlights` | Главные пункты программы. |
| `tour_inclusions` | Что входит в стоимость (`is_included = 1`) и что не входит (`0`). |
| `tour_photos` | Галерея тура. |
| `itinerary_days` | Маршрут по дням. |
| `tour_reviews` | Отзывы: перенесённые из архива (`source = 'seed'`) и оставленные на сайте (`'site'`) со статусом модерации. |
| `bookings` | Заявки на бронирование из формы на сайте. |
| `booking_events` | История заявки: каждая смена статуса, кто и когда её сделал, комментарий. |
| `admins` | Сотрудники с доступом к админ-панели. |
| `sessions` | Активные сессии входа. Хранится хеш токена, а не сам токен. |
| `schema_migrations` | Служебная: какие файлы миграций уже применены. |

## Нормализация

Схема приведена к третьей нормальной форме. Многозначные атрибуты тура — типы отдыха, месяцы сезона, пункты программы, состав цены, фотографии, дни маршрута — вынесены в отдельные таблицы со ссылкой на тур. Так каждое значение хранится один раз, и по нему можно искать и сортировать средствами SQL.

Одна денормализация сделана сознательно: в заявке хранится текст `destination_label` («Bali Experience · Индонезия»). Заявка — это документ на момент отправки: если тур переименуют или удалят, заявка должна остаться читаемой. Поэтому при удалении тура `tour_id` становится `NULL` (`ON DELETE SET NULL`), а текст сохраняется.

## Целостность данных

- **Внешние ключи** включены для каждого соединения (`PRAGMA foreign_keys = ON`). Дочерние таблицы тура удаляются вместе с ним (`ON DELETE CASCADE`), история заявки удаляется вместе с заявкой.
- **Ограничения `CHECK`** не дают записать недопустимые значения: длительность 1–60 дней, цена больше нуля, рейтинг 1–5, статусы только из списка.
- **Уникальность**: `slug` тура, номер заявки `reference`, email сотрудника без учёта регистра (`COLLATE NOCASE`).
- **Транзакции**: создание заявки вместе с первой записью истории, смена статуса вместе с записью в историю и первичное наполнение базы выполняются атомарно.

## Представление и триггеры

**`tour_ratings`** — представление, которое считает текущий рейтинг каждого тура. К историческому среднему `base_rating` по `base_reviews_count` отзывам добавляются оценки из одобренных отзывов с сайта. Поэтому одобрение отзыва в админке сразу меняет рейтинг на карточке тура, и хранить пересчитанное значение отдельно не нужно.

**`trg_bookings_reference`** — после вставки заявки присваивает ей номер вида `PLAN-2026-00042` из года и идентификатора.

**`trg_bookings_touch`** и **`trg_tours_touch`** обновляют `updated_at` при любом изменении строки.

## Индексы

| Индекс | Зачем |
| --- | --- |
| `idx_tours_published_popularity` | Каталог: опубликованные туры в порядке популярности. |
| `idx_tours_region` | Фильтр по региону и подсчёт туров в регионе. |
| `idx_tour_types_type` | Фильтр по типу отдыха. |
| `idx_tour_reviews_tour_status` | Одобренные отзывы на странице тура и расчёт рейтинга. |
| `idx_tour_reviews_status_created` | Очередь модерации. |
| `idx_bookings_status_created`, `idx_bookings_created` | Список заявок с фильтром по статусу и график за 14 дней. |
| `idx_bookings_tour` | Число заявок по турам. |
| `idx_booking_events_booking` | История конкретной заявки. |
| `idx_sessions_expires` | Очистка просроченных сессий. |

## Примеры запросов

Каталог с фильтрами: пляжные туры до $1 500, сначала дешёвые. Так сервер выполняет `GET /api/tours?type=beach&budget=1500&sort=price-asc`:

```sql
SELECT t.slug, t.title, t.price, r.rating
FROM tours t
JOIN tour_ratings r ON r.tour_id = t.id
WHERE t.is_published = 1
  AND t.price <= 1500
  AND EXISTS (SELECT 1 FROM tour_types tt WHERE tt.tour_id = t.id AND tt.type = 'beach')
ORDER BY t.price ASC, t.popularity ASC;
```

Заявки по дням для графика в админке:

```sql
SELECT substr(created_at, 1, 10) AS date, COUNT(*) AS count
FROM bookings
WHERE created_at >= :since
GROUP BY date;
```

Популярные туры по числу заявок:

```sql
SELECT t.title, COUNT(b.id) AS bookings
FROM bookings b
JOIN tours t ON t.id = b.tour_id
GROUP BY t.id
ORDER BY bookings DESC
LIMIT 5;
```

## Миграции и наполнение

Схема описана в `server/db/migrations/001_initial.sql`. При запуске сервер применяет все новые файлы миграций по порядку и записывает их в `schema_migrations`. Чтобы изменить схему, достаточно добавить файл `002_….sql`.

Если база пустая, сервер заполняет её сам:

- каталог — регионы, 17 туров со всеми связанными таблицами и архивные отзывы из `src/data`;
- демонстрационные заявки во всех статусах и отзывы на модерации, чтобы админ-панель не была пустой (отключается `SEED_DEMO_DATA=false`);
- первого администратора из `ADMIN_EMAIL` и `ADMIN_PASSWORD`.

Пересоздать базу с нуля:

```bash
npm run db:reset
```

## Безопасность

- Все запросы параметризованы, SQL-инъекции исключены. В поиске экранируются символы `%` и `_`.
- Пароли хранятся только как хеш `scrypt` с солью.
- Токен сессии случайный (256 бит), в базе лежит его SHA-256. Утечка файла базы не даёт войти в админку.
- Попытки входа ограничены: 10 за 15 минут с одного IP.

## Как посмотреть данные

Файл `data/plan.sqlite` открывается любым клиентом SQLite, например [DB Browser for SQLite](https://sqlitebrowser.org/) или расширением SQLite в VS Code. Там видны таблицы, представление и триггеры, можно выполнять запросы из примеров выше.
