import {
  CheckCircle2,
  CircleAlert,
  Info,
  TriangleAlert,
  X,
} from 'lucide-react'

const typeConfig = {
  success: {
    icon: CheckCircle2,
    iconClass: 'bg-emerald-100 text-emerald-700',
    accentClass: 'from-emerald-400 to-teal-500',
  },
  error: {
    icon: CircleAlert,
    iconClass: 'bg-red-100 text-red-700',
    accentClass: 'from-red-400 to-rose-500',
  },
  warning: {
    icon: TriangleAlert,
    iconClass: 'bg-amber-100 text-amber-700',
    accentClass: 'from-amber-400 to-orange-500',
  },
  info: {
    icon: Info,
    iconClass: 'bg-blue-100 text-blue-700',
    accentClass: 'from-blue-400 to-cyan-500',
  },
}

export default function AuthToast({
  type,
  title,
  description,
  onDismiss,
}) {
  const config = typeConfig[type] || typeConfig.info
  const Icon = config.icon

  return (
    <div
      role={type === 'error' || type === 'warning' ? 'alert' : 'status'}
      aria-live={type === 'error' || type === 'warning' ? 'assertive' : 'polite'}
      className="auth-toast relative flex w-[min(420px,calc(100vw-24px))] items-start gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pr-12 shadow-2xl shadow-slate-950/15"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${config.accentClass}`}
      />
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${config.iconClass}`}
      >
        <Icon size={20} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-black text-slate-950">{title}</span>
        {description && (
          <span className="mt-1 block text-xs leading-5 text-slate-600">
            {description}
          </span>
        )}
      </span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="absolute right-3 top-3 grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <X size={15} />
      </button>
    </div>
  )
}
