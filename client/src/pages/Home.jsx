import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Dumbbell,
  House,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  WalletCards,
  Zap,
} from 'lucide-react'
import ProductGrid from '../components/ProductGrid.jsx'
import {
  useCategories,
  useFeaturedProducts,
  useProducts,
} from '../hooks/useCatalog.js'

export default function Home() {
  const {
    data: categories = [],
    isLoading: categoriesLoading,
    isError: categoriesError,
  } = useCategories()
  const {
    data: featured = [],
    isLoading: featuredLoading,
    isError: featuredError,
  } = useFeaturedProducts()
  const {
    data: arrivals,
    isLoading: arrivalsLoading,
    isError: arrivalsError,
  } = useProducts({
    sort: 'newest',
    limit: 8,
  })

  const categoryIcons = [Smartphone, Shirt, House, Dumbbell, Sparkles, ShoppingBag]

  return (
    <div className="overflow-hidden">
      <section className="relative isolate bg-slate-950 px-4 py-16 text-white sm:py-24 lg:py-28">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-32 -top-40 size-[30rem] rounded-full bg-emerald-500/25 blur-3xl" />
          <div className="absolute -bottom-64 right-[-12%] size-[38rem] rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="hero-grid absolute inset-0 opacity-20" />
        </div>
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.05fr_.95fr]">
          <div className="animate-reveal">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200 backdrop-blur">
              <Zap size={14} fill="currentColor" />
              Made for Bangladesh
            </div>
            <h1 className="mt-6 max-w-3xl text-5xl font-black leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
              Everyday essentials,
              <span className="bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                {' '}beautifully simple.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
              Discover quality products, honest BDT pricing, and reliable
              delivery—all in one delightful shopping experience.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 font-black text-slate-950 shadow-lg shadow-emerald-400/20 transition hover:-translate-y-0.5 hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                Shop now
                <ArrowRight
                  size={18}
                  className="transition group-hover:translate-x-1"
                />
              </Link>
              <Link
                to="/track-order"
                className="inline-flex min-h-12 items-center rounded-xl border border-white/15 bg-white/5 px-6 py-3 font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/10"
              >
                Track your order
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">
              {['Secure checkout', 'Fast delivery', 'Easy support'].map(
                (label) => (
                  <span key={label} className="flex items-center gap-2">
                    <BadgeCheck size={17} className="text-emerald-300" />
                    {label}
                  </span>
                ),
              )}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg animate-reveal-delayed">
            <div className="absolute inset-10 rounded-full bg-emerald-400/20 blur-3xl" />
            <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.07] p-5 shadow-2xl backdrop-blur-md sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                    Trending today
                  </p>
                  <p className="mt-1 text-xl font-bold">Your daily favorites</p>
                </div>
                <span className="grid size-11 place-items-center rounded-2xl bg-emerald-400 text-slate-950">
                  <ShoppingBag size={22} />
                </span>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {[
                  ['Smart picks', Smartphone, 'from ৳999'],
                  ['Fresh style', Shirt, 'new arrivals'],
                  ['Home finds', House, 'best value'],
                  ['Daily deals', Sparkles, 'up to 40% off'],
                ].map(([label, Icon, caption], index) => (
                  <div
                    key={label}
                    className={`rounded-2xl border border-white/10 p-4 ${
                      index === 0
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/[0.07] text-white'
                    }`}
                  >
                    <Icon
                      size={25}
                      className={index === 0 ? '' : 'text-emerald-300'}
                    />
                    <p className="mt-4 font-bold">{label}</p>
                    <p
                      className={`mt-1 text-xs ${
                        index === 0 ? 'text-slate-700' : 'text-slate-400'
                      }`}
                    >
                      {caption}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="animate-float absolute -right-3 -top-7 rounded-2xl border border-white/15 bg-slate-900/90 px-4 py-3 shadow-xl backdrop-blur sm:-right-7">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-amber-400 text-slate-950">
                  <Star size={18} fill="currentColor" />
                </span>
                <div>
                  <p className="text-xs text-slate-400">Customer love</p>
                  <p className="font-black">4.9 / 5</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:py-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-600">
              Find your favorite
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              Shop by category
            </h2>
          </div>
          <Link
            to="/products"
            className="hidden items-center gap-1 text-sm font-bold text-emerald-700 hover:text-emerald-800 sm:flex"
          >
            View all <ChevronRight size={17} />
          </Link>
        </div>
        {categoriesLoading ? (
          <p className="mt-4" role="status">Loading categories...</p>
        ) : categoriesError ? (
          <p className="mt-4 text-red-700" role="alert">
            Categories are temporarily unavailable.
          </p>
        ) : categories.length === 0 ? (
          <p className="mt-4 text-slate-600">No categories are available yet.</p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((category, index) => {
              const Icon = categoryIcons[index % categoryIcons.length]
              return (
                <Link
                  key={category._id}
                  to={`/products?category=${category._id}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm transition duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-900/10"
                >
                  <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 transition group-hover:scale-110 group-hover:bg-emerald-600 group-hover:text-white">
                    <Icon size={23} />
                  </span>
                  <span className="mt-3 block font-bold text-slate-800">
                    {category.name}
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      <section className="bg-slate-100/70 px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">
                Handpicked for you
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                Featured products
              </h2>
            </div>
            <Link
              to="/products"
              className="hidden items-center gap-1 text-sm font-bold text-slate-700 hover:text-emerald-700 sm:flex"
            >
              Browse collection <ChevronRight size={17} />
            </Link>
          </div>
        {featuredLoading ? (
          <p className="mt-4" role="status">Loading products...</p>
        ) : featuredError ? (
          <p className="mt-4 text-red-700" role="alert">
            Featured products are temporarily unavailable.
          </p>
        ) : featured.length === 0 ? (
          <p className="mt-4 text-slate-600">No featured products yet.</p>
        ) : (
          <div className="mt-8">
            <ProductGrid products={featured} />
          </div>
        )}
        </div>
      </section>

      <section className="px-4 py-16 sm:py-20">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-600 to-teal-700 p-7 text-white shadow-2xl shadow-emerald-900/20 sm:p-10 lg:p-12">
          <div className="absolute -right-24 -top-24 size-72 rounded-full border-[50px] border-white/10" />
          <div className="absolute -bottom-28 left-1/3 size-64 rounded-full bg-cyan-300/15 blur-2xl" />
          <div className="relative flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-100">
                Your next great find
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                Explore the full collection
              </h2>
              <p className="mt-3 max-w-xl text-emerald-50">
                Search, compare, and discover exactly what fits your lifestyle
                and budget.
              </p>
            </div>
            <Link
              to="/products"
              className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 font-black text-emerald-800 shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-50"
            >
              Explore products
              <ArrowRight
                size={18}
                className="transition group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:pb-20">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-cyan-700">
          Just landed
        </p>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          New arrivals
        </h2>
        {arrivalsLoading ? (
          <p className="mt-4" role="status">Loading products...</p>
        ) : arrivalsError ? (
          <p className="mt-4 text-red-700" role="alert">
            New arrivals are temporarily unavailable.
          </p>
        ) : arrivals?.items?.length === 0 ? (
          <p className="mt-4 text-slate-600">No new products yet.</p>
        ) : (
          <div className="mt-8">
            <ProductGrid products={arrivals?.items || []} />
          </div>
        )}
      </section>

      <section className="border-y border-slate-200 bg-white px-4 py-16">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-600">
              The BazaarBD promise
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              Shopping made effortless
            </h2>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-3">
            {[
              [Truck, 'Bangladesh-wide delivery', 'Reliable delivery, wherever you are'],
              [WalletCards, 'Flexible payment', 'COD or secure SSLCommerz'],
              [ShieldCheck, 'Protected shopping', 'Secure account and checkout'],
            ].map(([Icon, label, description]) => (
              <div
                key={label}
                className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-6 transition hover:-translate-y-1 hover:border-emerald-200 hover:bg-white hover:shadow-xl hover:shadow-emerald-900/10"
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700 transition group-hover:rotate-3 group-hover:bg-emerald-600 group-hover:text-white">
                  <Icon size={23} />
                </span>
                <p className="mt-5 font-black text-slate-900">{label}</p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
