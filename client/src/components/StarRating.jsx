import { Star } from 'lucide-react'

export default function StarRating({ value = 0, onChange }) {
  return (
    <div className="flex gap-0.5" role="group" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const selected = star <= value
        return (
        <button
          key={star}
          type="button"
          onClick={() => onChange?.(star)}
          aria-label={`${star} star`}
          aria-pressed={value === star}
          className={`grid size-8 place-items-center rounded-lg transition hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-500 ${
            selected ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500'
          }`}
        >
          <Star size={19} fill={selected ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        )
      })}
    </div>
  )
}
