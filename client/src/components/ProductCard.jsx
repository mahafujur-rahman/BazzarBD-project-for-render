import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ImageOff,
  PackageCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'

export default function ProductCard({ product }) {
  const availableVariant = product.variants?.find(
    (item) =>
      item.isActive && item.stockOnHand - item.reservedQty > 0,
  )
  const variant = availableVariant || product.variants?.[0]
  const primaryImage =
    product.images?.find((image) => image.isPrimary) || product.images?.[0]
  const available = availableVariant
    ? availableVariant.stockOnHand - availableVariant.reservedQty
    : 0
  const discount = variant?.compareAtPrice > variant?.price
    ? Math.round(
        ((variant.compareAtPrice - variant.price) / variant.compareAtPrice) *
          100,
      )
    : 0

  return (
    <article className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06)] transition duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-[0_22px_55px_rgba(15,23,42,0.12)]">
      <Link
        to={`/products/${product.slug}`}
        className="relative block overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-emerald-50"
        aria-label={`View ${product.name}`}
      >
        <div className="aspect-[4/3]">
          {primaryImage?.url && (
            <img
              src={primaryImage.url}
              alt={primaryImage.alt || product.name}
              width="600"
              height="600"
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]"
            />
          )}
          {!primaryImage?.url && (
            <div className="grid h-full place-items-center text-slate-300">
              <div className="grid size-20 place-items-center rounded-3xl bg-white/80 shadow-sm">
                <ImageOff size={38} strokeWidth={1.5} />
              </div>
            </div>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-950/45 via-slate-950/10 to-transparent opacity-70 transition group-hover:opacity-100" />
        {discount > 0 && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-3 py-1.5 text-xs font-black text-white shadow-lg shadow-orange-500/25">
            <Sparkles size={12} />
            {discount}% OFF
          </span>
        )}
        {available > 0 && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/95 px-3 py-1.5 text-xs font-bold text-emerald-700 shadow-sm backdrop-blur">
            <PackageCheck size={13} />
            In stock
          </span>
        )}
      </Link>
      <div className="p-5">
        {product.category?.name && (
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-600">
            {product.category.name}
          </p>
        )}
        <h2 className="min-h-12 text-base font-black leading-snug text-slate-950">
          <Link
            to={`/products/${product.slug}`}
            className="transition hover:text-emerald-700"
          >
            {product.name}
          </Link>
        </h2>
        {variant && (
          <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-2xl font-black tracking-tight text-slate-950">
              ৳{variant.price}
            </span>
            {variant.compareAtPrice > variant.price && (
              <span className="text-sm font-medium text-slate-400 line-through decoration-rose-400">
                ৳{variant.compareAtPrice}
              </span>
            )}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
              available > 0
                ? available <= 5
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {available > 0
              ? available <= 5
                ? `Only ${available} left`
                : `${available} available`
              : 'Out of stock'}
          </span>
          <Link
            to={`/products/${product.slug}`}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-black text-white transition hover:bg-emerald-700"
          >
            <ShoppingBag size={14} />
            View
            <ArrowUpRight
              size={14}
              className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
        </div>
      </div>
    </article>
  )
}
