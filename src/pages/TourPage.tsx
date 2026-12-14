import { useParams } from 'react-router-dom'
import { useTourDetails } from '../hooks/useTours'
import { Page } from '../components/layout/Page'
import { TourDetails } from '../components/tours/TourDetails'
import { NotFoundPage } from './NotFoundPage'

export function TourPage() {
  const { slug = '' } = useParams()
  const { status, tour } = useTourDetails(slug)

  if (status === 'not-found') return <NotFoundPage />

  if (!tour) {
    return (
      <Page title="Загрузка тура">
        <div className="min-h-[80svh] bg-ink" aria-busy="true" aria-label="Загружаем тур">
          <div className="container-x flex min-h-[80svh] flex-col justify-end gap-5 pb-14 pt-32">
            <div className="skeleton h-6 w-48 opacity-20" />
            <div className="skeleton h-20 w-full max-w-2xl opacity-20" />
            <div className="skeleton h-5 w-72 opacity-20" />
          </div>
        </div>
      </Page>
    )
  }

  return (
    <Page title={`${tour.title} — ${tour.country}`} description={tour.summary}>
      <TourDetails tour={tour} />
    </Page>
  )
}
