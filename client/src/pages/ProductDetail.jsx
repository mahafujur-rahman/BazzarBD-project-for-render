import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImageOff,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react'
import { useProduct } from '../hooks/useCatalog.js'
import { useCart } from '../hooks/useCart.js'
import { useWishlist } from '../hooks/useWishlist.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useCheckoutLogin } from '../context/CheckoutLoginContext.jsx'
import { toast } from 'sonner'
import RatingSummary from '../components/RatingSummary.jsx'
import ReviewList from '../components/ReviewList.jsx'
import { useProductReviews } from '../hooks/useReviews.js'

export default function ProductDetail() {
  const { slug } = useParams()
  const { data: product, isLoading, isError } = useProduct(slug)
  const { addItem } = useCart()
  const { user } = useAuth()
  const { requestCheckoutLogin } = useCheckoutLogin()
  const navigate = useNavigate()
  const reviews = useProductReviews(product?._id)
  const {
    wishlist,
    isLoading: isWishlistLoading,
    addItem: addWishlistItem,
    removeItem: removeWishlistItem,
  } = useWishlist()
  const [variantId, setVariantId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [imageIndex, setImageIndex] = useState(0)
  const [wishlistUpdating, setWishlistUpdating] = useState(false)
  const [buyNowPending, setBuyNowPending] = useState(false)

  useEffect(() => {
    if (product?.variants?.length) {
      const purchasable = product.variants.find(
        (item) => item.isActive && item.stockOnHand - item.reservedQty > 0,
      )
      setVariantId((purchasable || product.variants[0])._id)
      setQuantity(1)
      setImageIndex(0)
    }
  }, [product])

  const variant = useMemo(
    () =>
      product?.variants?.find((item) => item._id === variantId) ||
      product?.variants?.[0],
    [product, variantId],
  )
  const isWishlisted = Boolean(
    product &&
      wishlist?.products?.some(
        (entry) => String(entry?._id || entry) === String(product._id),
      ),
  )

  async function handleWishlistToggle() {
    if (wishlistUpdating) return
    setWishlistUpdating(true)
    try {
      if (isWishlisted) {
        await removeWishlistItem(product._id)
        toast.success('Removed from wishlist')
      } else {
        await addWishlistItem(product._id)
        toast.success('Added to wishlist')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update wishlist')
    } finally {
      setWishlistUpdating(false)
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr]">
          <div className="aspect-square animate-pulse rounded-3xl bg-slate-200" />
          <div className="space-y-5">
            <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-14 animate-pulse rounded-xl bg-slate-200" />
          </div>
        </div>
      </div>
    )
  }
  if (isError || !product) {
    return <p className="p-8 text-red-600" role="alert">Product not found.</p>
  }

  const available = variant
    ? variant.stockOnHand - variant.reservedQty
    : 0
  const purchaseDisabled =
    !variant || !variant.isActive || available < 1
  const primaryImage =
    product.images?.find((image) => image.isPrimary) || product.images?.[0]
  const images = product.images?.length
    ? product.images
    : primaryImage
      ? [primaryImage]
      : []
  const discount =
    variant?.compareAtPrice > variant?.price
      ? Math.round(
          ((variant.compareAtPrice - variant.price) /
            variant.compareAtPrice) *
            100,
        )
      : 0

  async function handleAddToCart() {
    try {
      await addItem(product._id, variant._id, quantity)
      toast.success('Added to cart')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to add to cart')
    }
  }

  async function handleBuyNow() {
    if (purchaseDisabled || buyNowPending) return
    setBuyNowPending(true)
    try {
      await addItem(product._id, variant._id, quantity)
      if (!user) {
        requestCheckoutLogin()
        return
      }
      navigate('/checkout')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to start checkout')
    } finally {
      setBuyNowPending(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-12">
          <div className="product-gallery-enter">
            <div className="group relative aspect-square overflow-hidden rounded-[2rem] border border-slate-200 bg-gradient-to-br from-slate-100 to-emerald-50 shadow-xl shadow-slate-900/10">
              {images[imageIndex]?.url ? (
                <img
                  src={images[imageIndex].url}
                  alt={images[imageIndex].alt || product.name}
                  width="900"
                  height="900"
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
              ) : (
                <div className="grid h-full place-items-center text-slate-300">
                  <ImageOff size={58} strokeWidth={1.5} />
                </div>
              )}
              {discount > 0 && (
                <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3 py-1.5 text-xs font-black text-white shadow-lg shadow-orange-500/25">
                  <Sparkles size={13} />
                  {discount}% OFF
                </span>
              )}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setImageIndex((current) =>
                        current > 0 ? current - 1 : images.length - 1,
                      )
                    }
                    className="absolute left-4 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-800 shadow-lg backdrop-blur transition hover:bg-white"
                  >
                    <ChevronLeft size={21} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setImageIndex((current) =>
                        current < images.length - 1 ? current + 1 : 0,
                      )
                    }
                    className="absolute right-4 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-800 shadow-lg backdrop-blur transition hover:bg-white"
                  >
                    <ChevronRight size={21} />
                  </button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
                {images.map((image, index) => (
                  <button
                    key={image.publicId || index}
                    onClick={() => setImageIndex(index)}
                    aria-label={`View image ${index + 1}`}
                    className={`aspect-square overflow-hidden rounded-2xl border-2 bg-slate-100 transition ${
                      imageIndex === index
                        ? 'border-emerald-600 shadow-md shadow-emerald-600/20'
                        : 'border-transparent opacity-70 hover:border-slate-300 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={image.url}
                      alt=""
                      width="120"
                      height="120"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-info-enter lg:sticky lg:top-28 lg:self-start">
            {product.category?.name && (
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-emerald-700">
                <BadgeCheck size={14} />
                {product.category.name}
              </div>
            )}
            <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              {product.name}
            </h1>
            {product.shortDescription && (
              <p className="mt-4 text-base leading-7 text-slate-600">
                {product.shortDescription}
              </p>
            )}

            {variant && (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Price
                    </p>
                    <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                      <p className="text-3xl font-black tracking-tight text-slate-950">
                        ৳{variant.price}
                      </p>
                      {variant.compareAtPrice > variant.price && (
                        <p className="text-sm font-medium text-slate-400 line-through">
                          ৳{variant.compareAtPrice}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black ${
                      available > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    <PackageCheck size={14} />
                    {available > 0 ? `${available} in stock` : 'Out of stock'}
                  </span>
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-400">
                  SKU: {variant.sku}
                </p>
              </div>
            )}

            <fieldset className="mt-6">
              <legend className="text-sm font-black text-slate-900">
                Choose a variant
              </legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {product.variants.map((item) => {
                  const itemAvailable = item.stockOnHand - item.reservedQty
                  const selected = variantId === item._id
                  return (
                    <button
                      key={item._id}
                      type="button"
                      disabled={!item.isActive || itemAvailable < 1}
                      aria-pressed={selected}
                      onClick={() => {
                        setVariantId(item._id)
                        setQuantity(1)
                      }}
                      className={`rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${
                        selected
                          ? 'border-emerald-500 bg-emerald-50 shadow-md shadow-emerald-600/10'
                          : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/40'
                      }`}
                    >
                      <span className="block font-black text-slate-900">
                        {item.attributes
                          ?.map((attribute) => attribute.value)
                          .join(' / ') || item.sku}
                      </span>
                      <span className="mt-1 block text-xs font-semibold text-slate-500">
                        ৳{item.price} • {itemAvailable} available
                      </span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={purchaseDisabled || quantity <= 1}
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  className="grid size-10 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus size={17} />
                </button>
                <input
                  type="number"
                  aria-label="Quantity"
                  min="1"
                  max={available}
                  value={quantity}
                  disabled={purchaseDisabled}
                  onChange={(event) =>
                    setQuantity((current) => {
                      const requested = Number(event.target.value)
                      return Number.isFinite(requested)
                        ? Math.max(1, Math.min(available, requested))
                        : current
                    })
                  }
                  className="w-12 bg-transparent text-center font-black outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={purchaseDisabled || quantity >= available}
                  onClick={() =>
                    setQuantity((current) => Math.min(available, current + 1))
                  }
                  className="grid size-10 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus size={17} />
                </button>
              </div>
              <button
                type="button"
                disabled={purchaseDisabled}
                onClick={handleAddToCart}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 font-black text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-700 disabled:pointer-events-none disabled:opacity-50"
              >
                <ShoppingBag size={19} />
                Add to cart
              </button>
              <button
                type="button"
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={isWishlisted}
                disabled={isWishlistLoading || wishlistUpdating}
                onClick={handleWishlistToggle}
                className={`grid size-12 place-items-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isWishlisted
                    ? 'border-rose-200 bg-rose-50 text-rose-600'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600'
                }`}
              >
                <Heart size={20} className={isWishlisted ? 'fill-current' : ''} />
              </button>
            </div>

            <button
              type="button"
              disabled={purchaseDisabled || buyNowPending}
              onClick={handleBuyNow}
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-white px-5 text-sm font-black text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {buyNowPending ? 'Preparing checkout...' : 'Buy now'}
            </button>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <Truck size={20} className="text-emerald-600" />
                <div>
                  <p className="text-sm font-black text-slate-900">
                    Nationwide delivery
                  </p>
                  <p className="text-xs text-slate-500">Across Bangladesh</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <ShieldCheck size={20} className="text-emerald-600" />
                <div>
                  <p className="text-sm font-black text-slate-900">
                    Secure shopping
                  </p>
                  <p className="text-xs text-slate-500">Safe checkout</p>
                </div>
              </div>
            </div>

            {product.description && (
              <div className="mt-7 border-t border-slate-200 pt-7">
                <h2 className="text-lg font-black text-slate-950">
                  Product details
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {product.description}
                </p>
              </div>
            )}
          </div>
        </div>

        <section className="mt-14 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-600">
                Customer feedback
              </p>
              <h2 className="mt-1 text-2xl font-black text-slate-950">
                Reviews
              </h2>
            </div>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-[260px_1fr]">
            <RatingSummary rating={product.rating} />
            {reviews.isLoading ? (
              <p role="status">Loading approved reviews...</p>
            ) : reviews.isError ? (
              <p role="alert" className="text-red-600">
                Unable to load reviews.
              </p>
            ) : (
              <ReviewList reviews={reviews.data || []} />
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
