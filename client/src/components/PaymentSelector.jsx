import { Banknote, CreditCard, ShieldCheck } from 'lucide-react'

export default function PaymentSelector({
  value,
  onChange,
  enabledMethods = ['cod', 'sslcommerz'],
}) {
  const methods = [
    {
      value: 'cod',
      title: 'Cash on Delivery',
      description: 'Pay when your order arrives.',
      Icon: Banknote,
    },
    {
      value: 'sslcommerz',
      title: 'Online payment',
      description: 'Pay securely with SSLCommerz.',
      Icon: CreditCard,
    },
  ].filter((method) => enabledMethods.includes(method.value))

  return (
    <fieldset className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_14px_45px_rgba(15,23,42,0.05)] sm:p-6">
      <legend className="sr-only">Payment method</legend>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
          <CreditCard size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-black text-slate-950">Payment method</h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose the option that works best for you.
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {methods.map(({ value: method, title, description, Icon }) => {
          const selected = value === method
          return (
            <label
              key={method}
              className={`flex min-h-24 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                selected
                  ? 'border-emerald-500 bg-emerald-50/70 shadow-sm shadow-emerald-900/5'
                  : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value={method}
                checked={selected}
                onChange={() => onChange(method)}
                className="mt-1 h-4 w-4 shrink-0 accent-emerald-700 focus:ring-emerald-500"
              />
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${selected ? 'bg-white text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-900">{title}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
              </span>
            </label>
          )
        })}
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-500">
        <ShieldCheck size={14} className="text-emerald-700" aria-hidden="true" />
        Your payment details are handled securely.
      </p>
    </fieldset>
  )
}
