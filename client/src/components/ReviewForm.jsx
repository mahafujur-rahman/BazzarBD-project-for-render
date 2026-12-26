import { toast } from 'sonner'
import { useState } from 'react'
import { BadgeCheck, MessageSquareText, Send } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import StarRating from './StarRating.jsx'
import { useCreateReview } from '../hooks/useReviews.js'

const schema = z.object({
  title: z.string().trim().max(150, 'Keep the title under 150 characters'),
  comment: z.string().trim().min(3, 'Write at least 3 characters').max(5000),
})

export default function ReviewForm({ productId, orderId }) {
  const [rating, setRating] = useState(5)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', comment: '' },
  })
  const mutation = useCreateReview()

  async function submit(values) {
    setSubmitError('')
    try {
      await mutation.mutateAsync({
        productId,
        orderId,
        rating,
        ...values,
      })
      toast.success('Review submitted for moderation')
      setSubmitted(true)
      reset()
    } catch (error) {
      const message = error.response?.data?.message ||
        'Unable to submit review. Please try again.'
      setSubmitError(message)
      toast.error(message)
    }
  }

  if (submitted) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5 sm:p-6" role="status">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm">
            <BadgeCheck size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-black text-slate-950">Thanks for sharing your feedback</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Your review is awaiting moderation.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit(submit)}
      className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex items-start gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-5 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
          <MessageSquareText size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-black text-slate-950">Write a review</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Your feedback helps other shoppers make confident choices.
          </p>
        </div>
      </div>
      <div className="space-y-5 p-5 sm:p-6">
        {submitError && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {submitError}
          </p>
        )}
        <div>
          <p className="mb-2 text-sm font-bold text-slate-700">Your rating</p>
          <div className="inline-flex items-center gap-3 rounded-xl bg-amber-50/80 px-3 py-2">
            <StarRating value={rating} onChange={setRating} />
            <span className="text-xs font-black text-amber-800">{rating}/5</span>
          </div>
        </div>
        <label className="block text-sm font-bold text-slate-700">
          Review title
          <input
            {...register('title')}
            aria-label="Review title"
            aria-invalid={Boolean(errors.title)}
            placeholder="Summarize your experience"
            className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-normal text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
          />
          {errors.title && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{errors.title.message}</span>}
        </label>
        <label className="block text-sm font-bold text-slate-700">
          Your review
          <textarea
            {...register('comment')}
            aria-label="Your review"
            aria-invalid={Boolean(errors.comment)}
            placeholder="What did you like about this product?"
            rows={4}
            className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-normal leading-6 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
          />
          {errors.comment && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{errors.comment.message}</span>}
        </label>
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            disabled={mutation.isPending}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending ? 'Submitting...' : 'Submit review'}
            {!mutation.isPending && <Send size={15} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </form>
  )
}
