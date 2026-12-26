export default function ReviewList({ reviews = [] }) {
  if (!reviews.length) return <p>No approved reviews yet.</p>
  return (
    <div className="space-y-4">
      {reviews.map((review) => (
        <article key={review._id} className="rounded-xl border bg-white p-4">
          <p className="font-semibold">{review.title || `${review.rating} stars`}</p>
          <p className="mt-1 text-sm text-slate-500">
            {review.user?.name || 'Customer'} • {review.rating}/5
          </p>
          <p className="mt-3">{review.comment}</p>
        </article>
      ))}
    </div>
  )
}
