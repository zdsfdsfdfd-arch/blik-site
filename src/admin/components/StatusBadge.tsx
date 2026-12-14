import { BOOKING_STATUS_LABELS, REVIEW_STATUS_LABELS } from '../../lib/statuses'
import type { BookingStatus, ReviewStatus } from '../../types/api'

const BOOKING_TONES: Record<BookingStatus, string> = {
  new: 'bg-ocean-soft text-ocean-2',
  in_progress: 'bg-sand-soft text-[#6b5320]',
  confirmed: 'bg-[#e3f1e6] text-[#1d5c31]',
  completed: 'bg-paper-2 text-ink-2',
  cancelled: 'bg-[#f6e3e0] text-[#8c2a1c]',
}

const REVIEW_TONES: Record<ReviewStatus, string> = {
  pending: 'bg-sand-soft text-[#6b5320]',
  approved: 'bg-[#e3f1e6] text-[#1d5c31]',
  rejected: 'bg-[#f6e3e0] text-[#8c2a1c]',
}

const DOT: Record<BookingStatus | ReviewStatus, string> = {
  new: 'bg-ocean',
  in_progress: 'bg-[#b8892c]',
  confirmed: 'bg-[#2e8a4b]',
  completed: 'bg-muted',
  cancelled: 'bg-[#b23b2a]',
  pending: 'bg-[#b8892c]',
  approved: 'bg-[#2e8a4b]',
  rejected: 'bg-[#b23b2a]',
}

function Badge({ label, tone, dot }: { label: string; tone: string; dot: string }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge label={BOOKING_STATUS_LABELS[status]} tone={BOOKING_TONES[status]} dot={DOT[status]} />
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return <Badge label={REVIEW_STATUS_LABELS[status]} tone={REVIEW_TONES[status]} dot={DOT[status]} />
}
