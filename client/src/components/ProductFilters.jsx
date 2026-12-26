import { useCategories } from '../hooks/useCatalog.js'

export default function ProductFilters({ filters, onChange }) {
  const { data: categories = [] } = useCategories()

  function update(name, value) {
    onChange({ ...filters, [name]: value, page: 1 })
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Category
        <select
          value={filters.category || ''}
          onChange={(event) => update('category', event.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category._id} value={category._id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Minimum price
        <input
          type="number"
          min="0"
          value={filters.minPrice || ''}
          onChange={(event) => update('minPrice', event.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
        />
      </label>
      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Maximum price
        <input
          type="number"
          min="0"
          value={filters.maxPrice || ''}
          onChange={(event) => update('maxPrice', event.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
        />
      </label>
      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
        Availability
        <select
          value={filters.inStock || ''}
          onChange={(event) => update('inStock', event.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
        >
          <option value="">Any availability</option>
          <option value="true">In stock</option>
          <option value="false">Out of stock</option>
        </select>
      </label>
    </div>
  )
}
