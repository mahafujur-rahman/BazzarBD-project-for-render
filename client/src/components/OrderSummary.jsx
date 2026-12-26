import { Package, ShieldCheck } from 'lucide-react'

export default function OrderSummary({ quote, items }) {
  const pricing = quote?.pricing
  const summaryItems = quote?.items?.length ? quote.items : items

  return (
    <section
      aria-labelledby="order-summary-heading"
      className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.08)]"
    >
      <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="order-summary-heading" className="text-lg font-black tracking-tight text-slate-950">
              Order summary
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {items.length} {items.length === 1 ? 'item' : 'items'} in your order
            </p>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600">
            <Package size={19} aria-hidden="true" />
          </span>
        </div>
        <div className="mt-5 space-y-3">
          {summaryItems.map((item, index) => {
            const product = item.product
            const image =
              item.image?.url
                ? item.image
                : product?.images?.find((entry) => entry.isPrimary) ||
                  product?.images?.[0]
            const name = item.productName || product?.name || 'Product'
            const variant = product?.variants?.find(
              (entry) => entry._id === item.variantId,
            )
            const itemTotal =
              item.lineTotal ??
              (item.unitPrice != null
                ? item.unitPrice * item.quantity
                : variant?.price != null
                  ? variant.price * item.quantity
                  : null)

            return (
              <div
                key={`${item.productId || item.product || name}:${item.variantId || index}`}
                className="flex items-center gap-3"
              >
                <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                  {image?.url ? (
                    <img
                      src={image.url}
                      alt={image.alt || name}
                      width="56"
                      height="56"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package size={19} className="text-slate-300" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-bold leading-5 text-slate-800">
                    {name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Qty: {item.quantity}
                  </p>
                </div>
                {itemTotal != null && (
                  <span className="shrink-0 text-sm font-bold text-slate-800">
                    ৳{itemTotal}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {pricing && (
        <div className="space-y-3 px-5 py-5 text-sm sm:px-6">
          <p className="flex justify-between gap-4 text-slate-500">
            <span>Subtotal</span><span className="font-semibold text-slate-800">৳{pricing.subtotal}</span>
          </p>
          <p className="flex justify-between gap-4 text-slate-500">
            <span>
              Delivery
              {quote?.delivery && (
                <span className="mt-0.5 block text-xs text-slate-400">
                  Estimated {quote.delivery.estimatedDaysMin}–
                  {quote.delivery.estimatedDaysMax} days
                </span>
              )}
            </span>
            <span className="font-semibold text-slate-800">৳{pricing.deliveryFee}</span>
          </p>
          {pricing.discount > 0 && (
            <p className="flex justify-between gap-4 text-emerald-700">
              <span>Coupon savings</span><span className="font-bold">−৳{pricing.discount}</span>
            </p>
          )}
          {pricing.tax > 0 && (
            <p className="flex justify-between gap-4 text-slate-500">
              <span>Tax</span><span className="font-semibold text-slate-800">৳{pricing.tax}</span>
            </p>
          )}
          <div className="border-t border-dashed border-slate-200 pt-4">
            <p className="flex items-end justify-between gap-4">
              <span className="font-bold text-slate-700">Total</span>
              <span className="text-2xl font-black tracking-tight text-slate-950">
                ৳{pricing.grandTotal}
              </span>
            </p>
            <p className="mt-1 text-right text-[11px] font-medium text-slate-400">
              Inclusive of applicable taxes
            </p>
          </div>
        </div>
      )}
      {!pricing && (
        <div className="px-5 py-5 sm:px-6">
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
          <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-slate-100" />
          <p className="mt-4 text-xs leading-5 text-slate-500">
            Confirm your delivery address to calculate the final total.
          </p>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-xs font-medium text-slate-500 sm:px-6">
        <ShieldCheck size={15} className="text-emerald-700" aria-hidden="true" />
        No hidden fees at checkout
      </div>
    </section>
  )
}
