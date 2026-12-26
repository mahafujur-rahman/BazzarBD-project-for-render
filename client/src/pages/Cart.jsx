import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react'
import CartItem from '../components/CartItem.jsx'
import CartSummary from '../components/CartSummary.jsx'
import { useCart } from '../hooks/useCart.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useCheckoutLogin } from '../context/CheckoutLoginContext.jsx'
import { toast } from 'sonner'

export default function Cart() {
  const { user } = useAuth()
  const { requestCheckoutLogin } = useCheckoutLogin()
  const {
    cart,
    isLoading,
    isError,
    updateItem,
    removeItem,
    clear,
  } = useCart()
  const items = cart?.items || []

  async function handleUpdate(itemId, quantity) {
    try {
      await updateItem(itemId, quantity)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update cart')
    }
  }

  async function handleRemove(itemId) {
    try {
      await removeItem(itemId)
      toast.success('Item removed from cart')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to remove item')
    }
  }

  async function handleClear() {
    try {
      await clear()
      toast.success('Cart cleared')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to clear cart')
    }
  }

  const itemCount = items.reduce((count, item) => count + item.quantity, 0)

  function handleCheckoutClick(event) {
    if (user) return
    event.preventDefault()
    requestCheckoutLogin()
  }

  if (isLoading) {
    return (
      <div className="min-h-[65vh] bg-slate-50 px-4 py-10 sm:px-6" role="status">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold text-slate-500">Loading your cart…</p>
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-4">
              {[1, 2].map((item) => (
                <div key={item} className="flex animate-pulse gap-4 rounded-3xl border border-slate-200 bg-white p-5">
                  <div className="h-28 w-28 shrink-0 rounded-2xl bg-slate-100" />
                  <div className="flex-1 space-y-3 py-2">
                    <div className="h-4 w-2/3 rounded bg-slate-100" />
                    <div className="h-3 w-1/3 rounded bg-slate-100" />
                    <div className="h-4 w-1/4 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
            <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white" />
          </div>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-slate-50 px-4 py-12">
        <div className="max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.07)]">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <CircleAlert size={25} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-black text-slate-950">
            We couldn’t load your cart
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500" role="alert">
            Please refresh the page or try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
          >
            Refresh page
          </button>
        </div>
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="relative grid min-h-[65vh] place-items-center overflow-hidden bg-slate-50 px-4 py-14">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_20%_0%,_rgba(16,185,129,0.13),_transparent_35%),radial-gradient(circle_at_85%_12%,_rgba(14,165,233,0.09),_transparent_30%)]" />
        <section className="relative w-full max-w-xl rounded-[2rem] border border-slate-200/80 bg-white p-8 text-center shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-12">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <ShoppingBag size={29} aria-hidden="true" />
          </span>
          <p className="mt-5 text-xs font-black uppercase tracking-[0.16em] text-emerald-700">
            Your next favorite is waiting
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
            Your cart is empty
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">
            Browse the collection and add something special. Your picks will be saved here.
          </p>
          <Link
            to="/products"
            className="group mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-800"
          >
            Continue shopping
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-slate-100 pt-5 text-xs font-semibold text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-700" aria-hidden="true" />
              Secure checkout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck size={14} className="text-emerald-700" aria-hidden="true" />
              Nationwide delivery
            </span>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(circle_at_14%_0%,_rgba(16,185,129,0.13),_transparent_34%),radial-gradient(circle_at_88%_8%,_rgba(14,165,233,0.09),_transparent_30%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 transition hover:text-emerald-900"
            >
              <ArrowUpRight size={15} aria-hidden="true" />
              Continue shopping
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                Your cart
              </h1>
              <span className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-800 shadow-sm">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Review your selections before you head to checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-red-200 bg-white px-3.5 text-sm font-bold text-red-600 transition hover:border-red-300 hover:bg-red-50 sm:self-auto"
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear cart
          </button>
        </header>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
          <section aria-labelledby="cart-items-heading">
            <div className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm sm:px-5">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ShoppingBag size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="cart-items-heading" className="text-sm font-black text-slate-900">
                    Shopping bag
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {items.length} {items.length === 1 ? 'product' : 'products'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                <Sparkles size={13} aria-hidden="true" />
                Review your items
              </span>
            </div>
            <div className="space-y-4">
              {items.map((item) => (
                <CartItem
                  key={item._id || `${item.productId}:${item.variantId}`}
                  item={item}
                  onUpdate={handleUpdate}
                  onRemove={handleRemove}
                />
              ))}
            </div>
          </section>
          <div className="lg:sticky lg:top-6">
            <CartSummary items={items} onCheckout={handleCheckoutClick} />
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 border-t border-slate-200/70 pt-5 text-xs font-semibold text-slate-400">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={15} className="text-emerald-700" aria-hidden="true" />
            Safe and secure checkout
          </span>
          <span className="inline-flex items-center gap-2">
            <Truck size={15} className="text-emerald-700" aria-hidden="true" />
            Convenient delivery across Bangladesh
          </span>
        </div>
      </div>
    </div>
  )
}
