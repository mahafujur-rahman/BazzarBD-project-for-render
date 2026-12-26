import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import AccountNavigation from '../components/AccountNavigation.jsx'
import AccountPageShell from '../components/AccountPageShell.jsx'
import {
  ArrowRight,
  Heart,
  ImageOff,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useCart } from '../hooks/useCart.js'
import { useWishlist } from '../hooks/useWishlist.js'

export default function Wishlist() {
  const { wishlist, isLoading, isError, removeItem } = useWishlist()
  const { addItem } = useCart()

  async function moveToCart(product) {
    const variant = product.variants?.find(
      (entry) =>
        entry.isActive &&
        entry.stockOnHand - entry.reservedQty > 0,
    )
    if (!variant) {
      toast.error('No active variant is available')
      return
    }

    try {
      await addItem(product._id, variant._id, 1)
      await removeItem(product._id)
      toast.success('Moved to cart')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to move to cart')
    }
  }

  async function handleRemove(productId) {
    try {
      await removeItem(productId)
      toast.success('Removed from wishlist')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to remove item')
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <AccountNavigation />
        <div className="h-9 w-52 animate-pulse rounded-lg bg-slate-200" />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="animate-pulse overflow-hidden rounded-3xl border border-slate-200 bg-white"
            >
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-3/4 rounded bg-slate-200" />
                <div className="h-4 w-1/2 rounded bg-slate-200" />
                <div className="h-11 rounded-xl bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <AccountNavigation />
        <div className="mx-auto mt-10 max-w-xl text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <XCircle size={28} />
          </span>
          <h1 className="mt-4 text-2xl font-black text-slate-900">
            Unable to load your wishlist
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Refresh the page to try again.
          </p>
        </div>
      </div>
    )
  }

  const products = wishlist?.products || []
  if (!products.length) {
    return (
      <div className="min-h-[calc(100vh-160px)] bg-slate-50/70 px-4 py-16 sm:py-24">
        <div className="mx-auto mb-8 max-w-7xl">
          <AccountNavigation />
        </div>
        <div className="mx-auto max-w-xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-12">
          <div className="relative mx-auto grid size-24 place-items-center">
            <div className="absolute inset-0 rounded-full bg-rose-100" />
            <div className="absolute inset-2 rounded-full bg-rose-50" />
            <Heart
              size={38}
              className="relative text-rose-500"
              fill="currentColor"
            />
          </div>
          <p className="mt-6 text-xs font-black uppercase tracking-[0.16em] text-rose-500">
            Saved for later
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
            Your wishlist is empty
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
            Save the products you love and come back anytime. Your favorites
            will be waiting right here.
          </p>
          <Link
            to="/products"
            className="group mt-7 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-700"
          >
            Explore products
            <ArrowRight
              size={17}
              className="transition group-hover:translate-x-1"
            />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <AccountPageShell
      eyebrow="Saved with love"
      title="My wishlist"
      description="All your favorite finds in one beautiful place, ready whenever you are."
      icon={Sparkles}
      maxWidth="max-w-7xl"
      action={
        <Link
          to="/products"
          className="hidden items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/15 sm:flex"
        >
          Discover more <ArrowRight size={17} />
        </Link>
      }
    >
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-rose-500">
              Your collection
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">
              {products.length} saved {products.length === 1 ? 'item' : 'items'}
            </h2>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product, index) => {
            const primaryImage =
              product.images?.find((image) => image.isPrimary) ||
              product.images?.[0]
            const prices = (product.variants || [])
              .map((variant) => variant.price)
              .filter((price) => Number.isFinite(price))
            const lowestPrice = prices.length > 0 ? Math.min(...prices) : null
            const availableVariant = product.variants?.find(
              (variant) =>
                variant.isActive &&
                variant.stockOnHand - variant.reservedQty > 0,
            )

            return (
              <article
                key={product._id}
                className="wishlist-card-enter group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-rose-200 hover:shadow-xl hover:shadow-rose-900/10"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <Link
                  to={`/products/${product.slug}`}
                  className="relative block aspect-[4/3] overflow-hidden bg-gradient-to-br from-slate-100 to-rose-50"
                  aria-label={`View ${product.name}`}
                >
                  {primaryImage?.url ? (
                    <img
                      src={primaryImage.url}
                      alt={primaryImage.alt || product.name}
                      width="400"
                      height="300"
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-slate-300">
                      <ImageOff size={42} strokeWidth={1.5} />
                    </div>
                  )}
                  <span className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-white/90 text-rose-500 shadow-lg backdrop-blur">
                    <Heart size={19} fill="currentColor" />
                  </span>
                  {availableVariant && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-black text-emerald-700 shadow-sm backdrop-blur">
                      <PackageCheck size={14} />
                      In stock
                    </span>
                  )}
                </Link>

                <div className="p-5">
                  {product.category?.name && (
                    <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-600">
                      {product.category.name}
                    </p>
                  )}
                  <h2 className="mt-2 line-clamp-2 text-lg font-black leading-snug text-slate-950">
                    <Link
                      to={`/products/${product.slug}`}
                      className="transition hover:text-emerald-700"
                    >
                      {product.name}
                    </Link>
                  </h2>
                  {lowestPrice !== null && (
                    <p className="mt-3 text-xl font-black tracking-tight text-slate-950">
                      <span className="mr-1 text-xs font-bold text-slate-400">
                        FROM
                      </span>
                      ৳{lowestPrice}
                    </p>
                  )}

                  <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
                    <button
                      onClick={() => moveToCart(product)}
                      disabled={!availableVariant}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white shadow-md shadow-emerald-600/15 transition hover:-translate-y-0.5 hover:bg-emerald-700 disabled:pointer-events-none disabled:opacity-50"
                    >
                      <ShoppingBag size={17} />
                      Move to cart
                    </button>
                    <button
                      onClick={() => handleRemove(product._id)}
                      aria-label={`Remove ${product.name}`}
                      className="grid size-11 place-items-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
    </AccountPageShell>
  )
}
