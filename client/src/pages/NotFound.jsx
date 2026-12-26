import { ArrowLeft, ArrowRight, Compass, Home, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <div className="relative isolate grid min-h-[70vh] place-items-center overflow-hidden bg-slate-950 px-4 py-16 text-center text-white sm:min-h-[75vh]">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,_rgba(16,185,129,0.2),_transparent_55%)]" />
      <div aria-hidden="true" className="absolute -left-24 top-1/3 -z-10 size-72 rounded-full bg-emerald-500/10 blur-3xl" />
      <section className="mx-auto max-w-xl">
        <div className="mx-auto grid size-20 place-items-center rounded-3xl border border-white/10 bg-white/5 text-emerald-300 shadow-2xl shadow-emerald-950/40">
          <Compass size={38} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <p className="mt-8 text-sm font-black uppercase tracking-[0.3em] text-emerald-300">Error 404</p>
        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">Page not found</h1>
        <p className="mx-auto mt-5 max-w-md text-sm leading-7 text-slate-300 sm:text-base">
          This page may have moved, or the link may be incorrect. Let’s help you find your way back.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-4 focus:ring-emerald-300/30"
          >
            <Home size={17} aria-hidden="true" />
            Go to homepage
          </Link>
          <Link
            to="/products"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-bold text-white transition hover:bg-white/10 focus:outline-none focus:ring-4 focus:ring-white/15"
          >
            <Search size={17} aria-hidden="true" />
            Browse products
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-6 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-400 transition hover:text-white focus:outline-none focus:ring-2 focus:ring-white/30"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Go back
        </button>
      </section>
    </div>
  )
}
