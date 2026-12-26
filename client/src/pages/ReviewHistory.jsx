import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageSquareText,
  Package,
  Star,
  XCircle,
} from 'lucide-react'
import AccountNavigation from '../components/AccountNavigation.jsx'
import AccountPageShell from '../components/AccountPageShell.jsx'
import { useMyReviews } from '../hooks/useReviews.js'

const reviewStatus = {
  pending: {
    label: 'Under review',
    icon: Clock3,
    classes: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  approved: {
    label: 'Published',
    icon: CheckCircle2,
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  rejected: {
    label: 'Not approved',
    icon: XCircle,
    classes: 'border-rose-200 bg-rose-50 text-rose-700',
  },
}

function formatReviewDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function ReviewCard({ review, index }) {
  const status = reviewStatus[review.status] || reviewStatus.pending
  const StatusIcon = status.icon
  const productName = review.product?.name || 'Product unavailable'
  const card = (
    <article
      className="order-card-enter overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_14px_45px_rgba(15,23,42,0.05)] transition duration-300 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-900/10"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Package size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                Product reviewed
              </p>
              <h2 className="mt-1 truncate text-base font-black text-slate-950">
                {productName}
              </h2>
            </div>
          </div>
          <span className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-black ${status.classes}`}>
            <StatusIcon size={14} aria-hidden="true" />
            {status.label}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-4">
          <span
            className="inline-flex items-center gap-0.5 text-amber-500"
            aria-label={`${review.rating} out of 5 stars`}
          >
            {Array.from({ length: 5 }, (_, starIndex) => (
              <Star
                key={starIndex}
                size={15}
                fill={starIndex < review.rating ? 'currentColor' : 'none'}
                className={starIndex < review.rating ? '' : 'text-slate-200'}
                aria-hidden="true"
              />
            ))}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <CalendarDays size={13} aria-hidden="true" />
            {formatReviewDate(review.createdAt)}
          </span>
          {review.verifiedPurchase && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-800">
              <BadgeCheck size={12} aria-hidden="true" />
              Verified purchase
            </span>
          )}
        </div>

        {(review.title || review.comment) && (
          <div className="mt-4 rounded-2xl bg-slate-50/80 p-4 sm:p-5">
            {review.title && (
              <h3 className="text-sm font-black text-slate-900">
                {review.title}
              </h3>
            )}
            {review.comment && (
              <p className={`text-sm leading-6 text-slate-600 ${review.title ? 'mt-2' : ''}`}>
                {review.comment}
              </p>
            )}
          </div>
        )}
      </div>
      {review.product?.slug && (
        <Link
          to={`/products/${review.product.slug}`}
          className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50/60 sm:px-6"
        >
          View product
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </article>
  )

  return card
}

export default function ReviewHistory() {
  const { data = [], isLoading, isError } = useMyReviews()
  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <AccountNavigation />
        <p className="mt-8 text-sm font-medium text-slate-600" role="status">
          Loading reviews...
        </p>
        <div className="mt-5 grid gap-4">
          {[1, 2].map((item) => (
            <div key={item} className="animate-pulse rounded-3xl border border-slate-200 bg-white p-6">
              <div className="h-5 w-1/3 rounded bg-slate-100" />
              <div className="mt-5 h-16 rounded-2xl bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <AccountNavigation />
        <p className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          Unable to load reviews. Please refresh the page and try again.
        </p>
      </div>
    )
  }

  const approvedCount = data.filter((review) => review.status === 'approved').length
  const pendingCount = data.filter((review) => review.status === 'pending').length

  return (
    <AccountPageShell
      eyebrow="Your feedback"
      title="My reviews"
      description="See the feedback you have shared and the latest review status."
      icon={MessageSquareText}
    >
        <section aria-label="Review summary" className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <p className="text-xs font-bold text-slate-500">Total reviews</p>
            <p className="mt-1 text-2xl font-black text-slate-950">{data.length}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4">
            <p className="text-xs font-bold text-emerald-800">Published</p>
            <p className="mt-1 text-2xl font-black text-emerald-900">{approvedCount}</p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4">
            <p className="text-xs font-bold text-amber-800">Under review</p>
            <p className="mt-1 text-2xl font-black text-amber-900">{pendingCount}</p>
          </div>
        </section>

        <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">
              Your contribution
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-950">
              {data.length} {data.length === 1 ? 'review' : 'reviews'}
            </h2>
          </div>
        </div>

        {!data.length ? (
          <section className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-sm sm:py-14">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
              <MessageSquareText size={24} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-black text-slate-950">
              No reviews yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Once you review a delivered product, your feedback and its status will appear here.
            </p>
            <Link
              to="/orders"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition hover:bg-emerald-800"
            >
              View your orders
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>
        ) : (
          <div className="mt-4 grid gap-4">
            {data.map((review, index) => (
              <ReviewCard key={review._id} review={review} index={index} />
            ))}
          </div>
        )}
    </AccountPageShell>
  )
}
