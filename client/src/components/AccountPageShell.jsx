import AccountNavigation from './AccountNavigation.jsx'

export default function AccountPageShell({
  eyebrow,
  title,
  description,
  icon: Icon,
  action,
  children,
  maxWidth = 'max-w-6xl',
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-[radial-gradient(circle_at_12%_0%,rgba(16,185,129,0.14),transparent_36%),radial-gradient(circle_at_88%_8%,rgba(14,165,233,0.09),transparent_32%)]"
      />
      <div className={`relative mx-auto ${maxWidth} px-4 py-8 sm:px-6 sm:py-10 lg:px-8`}>
        <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-900 px-6 py-8 text-white shadow-[0_24px_70px_rgba(15,23,42,0.16)] sm:px-8 sm:py-10">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-24 size-72 rounded-full bg-emerald-300/10 blur-3xl"
          />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
                {Icon && <Icon size={15} aria-hidden="true" />}
                {eyebrow}
              </p>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50/75 sm:text-base">
                {description}
              </p>
            </div>
            {action}
          </div>
        </header>

        <div className="mt-6">
          <AccountNavigation />
        </div>

        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
