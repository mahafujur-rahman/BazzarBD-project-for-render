import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  XCircle,
} from 'lucide-react'

const variants = {
  success: {
    Icon: CheckCircle2,
    iconClass: 'bg-emerald-100 text-emerald-700',
    accentClass: 'text-emerald-700',
  },
  pending: {
    Icon: Clock3,
    iconClass: 'bg-amber-100 text-amber-700',
    accentClass: 'text-amber-700',
  },
  failed: {
    Icon: XCircle,
    iconClass: 'bg-red-100 text-red-700',
    accentClass: 'text-red-700',
  },
}

export default function PaymentStatusCard({
  variant = 'pending',
  eyebrow,
  title,
  description,
  status,
  children,
}) {
  const config = variants[variant]
  const Icon = config.Icon

  return (
    <div className="relative isolate min-h-[65vh] overflow-hidden px-4 py-12 sm:px-6 sm:py-16">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.16),transparent_62%)]"
      />
      <section className="mx-auto max-w-xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_30px_80px_-35px_rgba(15,23,42,0.35)]">
        <div className="relative bg-slate-950 px-6 py-9 text-center text-white sm:px-10">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(52,211,153,0.18),transparent_58%)]"
          />
          <div className="relative">
            <div className={`mx-auto grid size-16 place-items-center rounded-2xl ${config.iconClass}`}>
              <Icon size={32} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className={`mt-5 text-xs font-black uppercase tracking-[0.24em] ${config.accentClass}`}>
              {eyebrow}
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight">{title}</h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-300">
              {description}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {status && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Backend status</p>
              <p className="mt-1 text-sm font-black capitalize text-slate-900">{status}</p>
            </div>
          )}
          {children}
          <Link
            to="/orders"
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-black text-white shadow-lg shadow-emerald-700/20 transition hover:bg-emerald-800"
          >
            View orders
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}
