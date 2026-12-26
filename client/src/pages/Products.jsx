import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  PackageSearch,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import ProductFilters from '../components/ProductFilters.jsx'
import ProductGrid from '../components/ProductGrid.jsx'
import ProductSort from '../components/ProductSort.jsx'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import { useProducts } from '../hooks/useCatalog.js'
import { getProductSearchSuggestions } from '../utils/productSearch.js'

const filterKeys = [
  'q',
  'category',
  'minPrice',
  'maxPrice',
  'inStock',
  'sort',
  'page',
  'limit',
]

function readFilters(params) {
  return Object.fromEntries(
    filterKeys
      .filter((key) => params.has(key))
      .map((key) => [key, params.get(key)]),
  )
}

export default function Products() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => readFilters(params), [params])
  const [search, setSearch] = useState(filters.q || '')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const skipDebouncedSearch = useRef(false)
  const debouncedSearch = useDebouncedValue(search)

  useEffect(() => {
    setSearch(filters.q || '')
  }, [filters.q])

  useEffect(() => {
    if (skipDebouncedSearch.current) {
      skipDebouncedSearch.current = false
      return
    }
    const q = debouncedSearch.trim()
    setParams((current) => {
      if ((current.get('q') || '') === q) return current
      const next = new URLSearchParams(current)
      if (q) next.set('q', q)
      else next.delete('q')
      next.set('page', '1')
      return next
    }, { replace: true })
  }, [debouncedSearch, setParams])

  const queryFilters = useMemo(
    () => ({
      sort: filters.sort || 'newest',
      page: filters.page || '1',
      limit: filters.limit || '12',
      ...filters,
    }),
    [filters],
  )
  const { data: catalogData } = useProducts({
    sort: 'newest',
    page: '1',
    limit: '50',
  })
  const { data, isLoading, isError, error } = useProducts(queryFilters)
  const catalogItems = useMemo(
    () => catalogData?.items || [],
    [catalogData],
  )
  const fuzzyFallbackItems = useMemo(
    () => getProductSearchSuggestions(search, catalogItems, 12),
    [catalogItems, search],
  )
  const serverItems = data?.items || []
  const items =
    serverItems.length > 0 || !search.trim()
      ? serverItems
      : fuzzyFallbackItems
  const pagination = data?.pagination
  const currentPage = Number(pagination?.page || 1)
  const totalPages = Number(pagination?.pages || 0)
  const suggestions = useMemo(
    () => getProductSearchSuggestions(search, catalogItems),
    [catalogItems, search],
  )

  const visiblePages = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, index) => index + 1)
    }
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4))
    return Array.from({ length: 5 }, (_, index) => start + index)
  }, [currentPage, totalPages])

  function updateFilters(nextFilters) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const key of filterKeys.filter((filter) => filter !== 'q')) {
        const value = nextFilters[key]
        if (value === '' || value === undefined || value === null) {
          next.delete(key)
        } else {
          next.set(key, String(value))
        }
      }
      return next
    })
  }

  function changePage(page) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('page', String(page))
      return next
    })
  }

  function applySearch(value) {
    skipDebouncedSearch.current = true
    setSearch(value)
    setSuggestionsOpen(false)
    setActiveSuggestion(-1)
    setParams((current) => {
      const next = new URLSearchParams(current)
      const q = value.trim()
      if (q) next.set('q', q)
      else next.delete('q')
      next.set('page', '1')
      return next
    })
  }

  function handleSearchKeyDown(event) {
    if (event.key === 'Escape') {
      setSuggestionsOpen(false)
      setActiveSuggestion(-1)
      return
    }
    if (!suggestionsOpen || suggestions.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveSuggestion((current) =>
        current < suggestions.length - 1 ? current + 1 : 0,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveSuggestion((current) =>
        current > 0 ? current - 1 : suggestions.length - 1,
      )
    } else if (event.key === 'Enter' && activeSuggestion >= 0) {
      event.preventDefault()
      applySearch(suggestions[activeSuggestion].name)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70">
      <section className="relative overflow-hidden border-b border-emerald-100 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 px-4 py-12 text-white sm:px-6 sm:py-16 lg:px-8">
        <div className="absolute -right-24 -top-32 size-80 rounded-full bg-emerald-300/15 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 size-64 rounded-full bg-cyan-300/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">
            <Sparkles size={14} />
            Explore BazaarBD
          </div>
          <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">
            Find your next favorite
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-100/80 sm:text-base">
            Browse quality products, compare prices, and discover the perfect
            match for your needs.
          </p>
          <label className="mt-7 block max-w-2xl">
            <span className="sr-only">Search products</span>
            <span className="flex items-center rounded-2xl border border-white/15 bg-white/10 p-1.5 shadow-2xl backdrop-blur-md transition focus-within:border-emerald-300/60 focus-within:bg-white/15">
              <Search className="ml-3 shrink-0 text-emerald-200" size={20} />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setSuggestionsOpen(true)
                  setActiveSuggestion(-1)
                }}
                onFocus={() => setSuggestionsOpen(true)}
                onBlur={() => setSuggestionsOpen(false)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search products by name..."
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="product-search-suggestions"
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-emerald-100/60 sm:text-base"
              />
              {search && (
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applySearch('')}
                  aria-label="Clear search"
                  className="grid size-9 place-items-center rounded-xl text-emerald-100 transition hover:bg-white/10 hover:text-white"
                >
                  <X size={18} />
                </button>
              )}
            </span>
          </label>
          {suggestionsOpen && search.trim() && suggestions.length > 0 && (
            <div
              id="product-search-suggestions"
              role="listbox"
              className="relative z-20 mt-2 max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 p-2 shadow-2xl backdrop-blur-xl"
            >
              <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                Suggested products
              </p>
              {suggestions.map((product, index) => {
                const variant = product.variants?.[0]
                return (
                  <button
                    key={product._id}
                    type="button"
                    role="option"
                    aria-selected={index === activeSuggestion}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => applySearch(product.name)}
                    onMouseEnter={() => setActiveSuggestion(index)}
                    className={`flex w-full items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition ${
                      index === activeSuggestion
                        ? 'bg-emerald-400 text-slate-950'
                        : 'text-white hover:bg-white/10'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{product.name}</span>
                      {product.category?.name && (
                        <span
                          className={`mt-1 block text-xs ${
                            index === activeSuggestion
                              ? 'text-slate-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {product.category.name}
                        </span>
                      )}
                    </span>
                    {variant?.price !== undefined && (
                      <span className="shrink-0 text-sm font-black">
                        ৳{variant.price}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-black text-slate-900">
            <SlidersHorizontal size={18} className="text-emerald-600" />
            Refine your search
          </div>
          <ProductFilters filters={queryFilters} onChange={updateFilters} />
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-600">
              Curated collection
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">
              Products
            </h2>
          </div>
          <ProductSort
            value={queryFilters.sort}
            onChange={(sort) =>
              updateFilters({ ...queryFilters, sort, page: '1' })
            }
          />
        </div>

        {isLoading && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" role="status">
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <div className="aspect-square bg-slate-200" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-1/3 rounded bg-slate-200" />
                  <div className="h-5 w-3/4 rounded bg-slate-200" />
                  <div className="h-4 w-1/2 rounded bg-slate-200" />
                </div>
              </div>
            ))}
          </div>
        )}
        {isError && (
          <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700" role="alert">
            {error.response?.data?.message || 'Unable to load products'}
          </div>
        )}
        {!isLoading && !isError && items.length === 0 && (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center" role="status">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <PackageSearch size={28} />
            </span>
            <p className="mt-4 text-lg font-black text-slate-900">
              No products found
            </p>
            <p className="mt-2 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        )}
        {!isLoading && !isError && items.length > 0 && (
          <>
            <div
              key={currentPage}
              className="page-products-enter mt-8"
            >
              <ProductGrid products={items} />
            </div>
            {pagination && totalPages > 0 && (
              <nav
                className="mt-10 flex flex-wrap items-center justify-center gap-2"
                aria-label="Pagination"
              >
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => changePage(currentPage - 1)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:text-emerald-700 disabled:pointer-events-none disabled:opacity-40"
                >
                  <ArrowLeft size={16} />
                  Previous
                </button>
                <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                  {visiblePages.map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => changePage(page)}
                      aria-current={page === currentPage ? 'page' : undefined}
                      aria-label={`Page ${page}`}
                      className={`grid size-10 place-items-center rounded-lg text-sm font-black transition ${
                        page === currentPage
                          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                          : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => changePage(currentPage + 1)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:text-emerald-700 disabled:pointer-events-none disabled:opacity-40"
                >
                  Next
                  <ArrowRight size={16} />
                </button>
                <span className="basis-full text-center text-xs font-semibold text-slate-500" aria-live="polite">
                  Page {currentPage} of {totalPages}
                </span>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  )
}
