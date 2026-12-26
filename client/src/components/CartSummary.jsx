import { Link } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Truck } from 'lucide-react'

export default function CartSummary({ items, onCheckout }) {
  const subtotal = items.reduce((total, item) => {
    const variant = item.product?.variants?.find(
      (entry) => entry._id === item.variantId,
    )
    return total + (variant?.price || 0) * item.quantity
  }, 0)
  const itemCount = items.reduce((count, item) => count + item.quantity, 0)

  return (
    <aside
      aria-labelledby="cart-summary-heading"
      className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.08)]"
    >
      <div className="bg-slate-950 px-5 py-5 text-white sm:px-6">
        <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-300">
          Almost there
        </p>
        <h2 id="cart-summary-heading" className="mt-1 text-xl font-black tracking-tight">
          Order summary
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          {itemCount} {itemCount === 1 ? 'item' : 'items'} in your bag
        </p>
      </div>
      <div className="p-5 sm:p-6">
        <div className="space-y-3">
          <p className="flex items-center justify-between gap-4 text-sm text-slate-500">
            <span>Subtotal</span>
            <span className="font-bold text-slate-900" aria-label="Cart subtotal">
              ৳{subtotal}
            </span>
          </p>
          <p className="flex items-center justify-between gap-4 text-sm text-slate-500">
            <span className="inline-flex items-center gap-2">
              <Truck size={15} aria-hidden="true" />
              Delivery
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Calculated at checkout
            </span>
          </p>
        </div>
        <div className="mt-4 border-t border-dashed border-slate-200 pt-4">
          <p className="flex items-end justify-between gap-4">
            <span className="font-bold text-slate-700">Estimated total</span>
            <span className="text-2xl font-black tracking-tight text-slate-950">
              ৳{subtotal}
            </span>
          </p>
          <p className="mt-1 text-right text-[11px] font-medium text-slate-400">
            Delivery fee added at checkout
          </p>
        </div>
        <Link
          to="/checkout"
          onClick={onCheckout}
          className="group mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-black text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800"
        >
          Continue to checkout
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-400">
          <ShieldCheck size={14} className="text-emerald-700" aria-hidden="true" />
          Secure checkout · multiple payment options
        </p>
      </div>
    </aside>
  )
}

