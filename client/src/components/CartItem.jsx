import { ImageOff, Minus, PackageCheck, Plus, Trash2 } from 'lucide-react'

export default function CartItem({ item, onUpdate, onRemove }) {
  const product = item.product
  const variant = product?.variants?.find(
    (entry) => entry._id === item.variantId,
  )
  const itemId = item._id || `${item.productId}:${item.variantId}`
  const available = variant
    ? variant.stockOnHand - variant.reservedQty
    : 0
  const unavailable = !product || product.status !== 'active' || !variant?.isActive
  const primaryImage =
    product?.images?.find((image) => image.isPrimary) ||
    product?.images?.[0]
  const unitPrice = variant?.price || 0
  const lineTotal = unitPrice * item.quantity
  const attributes = variant?.attributes
    ?.map((attribute) => attribute.value)
    .filter(Boolean)
    .join(' / ')

  return (
    <article className="group rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_12px_35px_rgba(15,23,42,0.045)] transition duration-200 hover:border-emerald-200 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)] sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-5">
        <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-2xl border border-slate-100 bg-gradient-to-br from-slate-50 to-emerald-50 sm:h-32 sm:w-32">
          {primaryImage?.url ? (
          <img
            src={primaryImage.url}
            alt={primaryImage.alt || product.name}
            width="128"
            height="128"
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          ) : (
            <div className="grid h-full place-items-center text-slate-300">
              <ImageOff size={34} strokeWidth={1.5} aria-hidden="true" />
            </div>
          )}
          {!unavailable && available > 0 && (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/90 px-2.5 py-1 text-[10px] font-black text-emerald-800 shadow-sm backdrop-blur">
              <PackageCheck size={12} aria-hidden="true" />
              In stock
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-black leading-6 text-slate-950 sm:text-lg">
                {product?.name || 'Product unavailable'}
              </h2>
              {(attributes || variant?.sku) && (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {attributes || variant?.sku}
                </p>
              )}
              <p className="mt-2 text-sm font-bold text-emerald-800">
                ৳{unitPrice}
                <span className="ml-1 text-xs font-medium text-slate-400">
                  each
                </span>
              </p>
              {(unavailable || available < item.quantity) && (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800" role="status">
                  {unavailable
                    ? 'This product or variant is no longer available.'
                    : `Only ${available} currently available.`}
                </p>
              )}
            </div>
            <div className="hidden shrink-0 text-right sm:block">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Item total
              </p>
              <p className="mt-1 text-lg font-black tracking-tight text-slate-950">
                ৳{lineTotal}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => onUpdate(itemId, Math.max(1, item.quantity - 1))}
                disabled={item.quantity <= 1}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-950 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <span
                aria-label="Quantity"
                className="min-w-9 text-center text-sm font-black text-slate-900"
              >
                {item.quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => onUpdate(itemId, item.quantity + 1)}
                disabled={item.quantity >= available}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-950 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-sm font-black text-slate-950 sm:hidden">
                ৳{lineTotal}
              </p>
              <button
                type="button"
                aria-label="Remove item"
                onClick={() => onRemove(itemId)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold text-slate-500 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
              >
                <Trash2 size={15} aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
