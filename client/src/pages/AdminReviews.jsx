import { useState } from 'react'
import { toast } from 'sonner'
import {
  useAdminReviews,
  useModerateReview,
} from '../hooks/useReviews.js'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import {
  Check,
  CheckCircle2,
  MessageSquareText,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react'

function statusStyles(status) {
  if (status === 'approved') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
  if (status === 'rejected') {
    return 'border-red-200 bg-red-50 text-red-700'
  }
  return 'border-amber-200 bg-amber-50 text-amber-700'
}

function RatingStars({ rating }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={15}
          className={index < rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}
          aria-hidden="true"
        />
      ))}
    </div>
  )
}

export default function AdminReviews() {
  const [notes, setNotes] = useState({})
  const { data = [], isLoading, isError } = useAdminReviews()
  const moderation = useModerateReview()

  if (isLoading) return <AdminPageHeader eyebrow="Customer feedback" title="Reviews" description="Loading reviews..." />
  if (isError) return <div role="alert" className="rounded-3xl border border-red-200 bg-white p-8 text-red-700">Unable to load reviews.</div>

  const pendingCount = data.filter((item) => item.status === 'pending').length
  const approvedCount = data.filter((item) => item.status === 'approved').length

  return (
    <div className="space-y-6">
      <AdminPageHeader eyebrow="Customer feedback" title="Reviews" description="Moderate verified product feedback and keep private audit notes." />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['All reviews', data.length, MessageSquareText, 'bg-sky-50 text-sky-700'],
          ['Pending', pendingCount, Star, 'bg-amber-50 text-amber-700'],
          ['Approved', approvedCount, CheckCircle2, 'bg-emerald-50 text-emerald-700'],
        ].map(([label, value, Icon, tone]) => (
          <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
                <Icon size={19} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                <p className="text-2xl font-black text-slate-950">{value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Moderation queue</p>
            <h2 className="mt-1 text-xl font-black text-slate-950">Customer reviews</h2>
          </div>
          <p className="text-sm text-slate-500">{data.length} review{data.length === 1 ? '' : 's'}</p>
        </div>

        {!data.length && (
          <p className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-500">
            No reviews to moderate.
          </p>
        )}

        {data.map((review) => (
          <article
            key={review._id}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-emerald-100 text-sky-700">
                  <MessageSquareText size={21} />
                </div>
                <div>
                  <p className="text-lg font-black text-slate-950">{review.product?.name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    by {review.user?.name || 'Customer'}
                  </p>
                  <div className="mt-2">
                    <RatingStars rating={review.rating} />
                  </div>
                </div>
              </div>
              <span className={`w-fit rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${statusStyles(review.status)}`}>
                {review.status}
              </span>
            </div>

            <blockquote className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-4 text-sm leading-6 text-slate-700">
              “{review.comment}”
            </blockquote>

            {review.moderationNote && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                <p><span className="font-bold">Private note:</span> {review.moderationNote}</p>
              </div>
            )}

            <label className="mt-5 block text-sm font-bold text-slate-700">
              Private moderation note
              <textarea
                aria-label={`Moderation note for ${review.product?.name || 'review'}`}
                value={notes[review._id] ?? review.moderationNote ?? ''}
                maxLength={1000}
                rows={3}
                onChange={(event) => setNotes((current) => ({ ...current, [review._id]: event.target.value }))}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-normal text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
            </label>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                ['approved', 'Approve', Check, 'bg-emerald-700 hover:bg-emerald-800'],
                ['rejected', 'Reject', X, 'bg-red-600 hover:bg-red-700'],
              ].map(([status, label, Icon, tone]) => (
                <button
                  key={status}
                  disabled={moderation.isPending}
                  onClick={() =>
                    moderation.mutate(
                      {
                        id: review._id,
                        payload: {
                          status,
                          moderationNote: notes[review._id] ?? review.moderationNote ?? '',
                        },
                      },
                      {
                        onSuccess: () => toast.success(`Review ${status}`),
                        onError: (error) => toast.error(error.response?.data?.message || 'Unable to moderate review'),
                      },
                    )
                  }
                  className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-sm transition disabled:opacity-50 ${tone}`}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}
