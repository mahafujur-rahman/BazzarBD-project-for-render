export default function ProductSort({ value, onChange }) {
  return (
    <label className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
      Sort by
      <select
        aria-label="Sort"
        value={value || 'newest'}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold normal-case tracking-normal text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
      >
        <option value="newest">Newest</option>
        <option value="price_asc">Price: low to high</option>
        <option value="price_desc">Price: high to low</option>
      </select>
    </label>
  )
}
