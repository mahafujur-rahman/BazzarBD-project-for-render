export default function AdminPageHeader({
  eyebrow,
  title,
  description,
  action,
}) {
  return (
    <header className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white px-5 py-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:px-6">
      <div className="absolute inset-y-0 right-0 w-40 bg-[radial-gradient(circle_at_top_right,_rgba(16,185,129,0.12),_transparent_65%)]" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div>
          {eyebrow && (
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
              {eyebrow}
            </p>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">{title}</h1>
          {description && (
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{description}</p>
          )}
        </div>
        {action}
      </div>
    </header>
  )
}
