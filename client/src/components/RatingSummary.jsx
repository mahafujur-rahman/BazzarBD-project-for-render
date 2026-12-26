export default function RatingSummary({ rating }) {
  const distribution = rating?.distribution || [0, 0, 0, 0, 0]
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-3xl font-bold">{rating?.average || 0}</p>
      <p className="text-sm text-slate-500">{rating?.count || 0} approved reviews</p>
      {[5, 4, 3, 2, 1].map((star) => (
        <div key={star} className="mt-2 flex items-center gap-2 text-sm">
          <span>{star}★</span>
          <div className="h-2 flex-1 rounded bg-slate-200">
            <div
              className="h-2 rounded bg-yellow-500"
              style={{
                width: `${rating?.count ? (distribution[star - 1] / rating.count) * 100 : 0}%`,
              }}
            />
          </div>
          <span>{distribution[star - 1]}</span>
        </div>
      ))}
    </div>
  )
}
