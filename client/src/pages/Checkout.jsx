import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleHelp,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TicketPercent,
} from 'lucide-react'
import AddressForm from '../components/AddressForm.jsx'
import OrderSummary from '../components/OrderSummary.jsx'
import PaymentSelector from '../components/PaymentSelector.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useAddresses } from '../hooks/useAddresses.js'
import { useCart } from '../hooks/useCart.js'
import { useCheckoutQuote, useCreateOrder } from '../hooks/useCheckout.js'
import { initiatePayment } from '../services/paymentService.js'
import { useValidateCoupon } from '../hooks/useCoupons.js'
import { useCheckoutLogin } from '../context/CheckoutLoginContext.jsx'

const PENDING_ORDER_KEY = 'bazaarbd_pending_order_request'

function getOrderRequest(fingerprint) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(PENDING_ORDER_KEY) || 'null')
    if (stored?.fingerprint === fingerprint) return stored
  } catch {
    sessionStorage.removeItem(PENDING_ORDER_KEY)
  }

  const request = {
    fingerprint,
    idempotencyKey: globalThis.crypto.randomUUID(),
  }
  sessionStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(request))
  return request
}

export default function Checkout() {
  const { user } = useAuth()
  const { requestCheckoutLogin } = useCheckoutLogin()
  const emailVerificationRequired =
    Boolean(user) && user.role === 'customer' && user.emailVerified !== true
  const { cart, isLoading: cartLoading } = useCart()
  const { addresses, add } = useAddresses()
  const navigate = useNavigate()
  const [address, setAddress] = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [couponCode, setCouponCode] = useState('')
  const [couponValidation, setCouponValidation] = useState(null)
  const createOrder = useCreateOrder()
  const validateCoupon = useValidateCoupon()
  const orderSubmitLock = useRef(false)

  const items = useMemo(
    () =>
      (cart?.items || []).map((item) => ({
        productId: item.productId || item.product?._id,
        variantId: item.variantId,
        quantity: item.quantity,
        product: item.product,
      })),
    [cart],
  )

  const quotePayload = useMemo(
    () => ({
      items: items.map(({ productId, variantId, quantity }) => ({
        productId,
        variantId,
        quantity,
      })),
      address,
      couponCode: couponCode || undefined,
    }),
    [items, address, couponCode],
  )
  const quote = useCheckoutQuote(
    quotePayload,
    Boolean(address && items.length),
  )

  useEffect(() => {
    const enabledMethods =
      quote.data?.delivery?.enabledPaymentMethods || ['cod', 'sslcommerz']
    if (!enabledMethods.includes(paymentMethod)) {
      setPaymentMethod(enabledMethods[0])
    }
  }, [paymentMethod, quote.data?.delivery?.enabledPaymentMethods])

  useEffect(() => {
    if (!address && addresses.length) {
      const preferred = addresses.find((saved) => saved.isDefault)
      if (preferred) setAddress(preferred)
    }
  }, [address, addresses])

  async function submitAddress(values) {
    if (user) {
      try {
        await add(values)
      } catch (error) {
        toast.error(error.response?.data?.message || 'Unable to save address')
        return
      }
    }
    setAddress(values)
  }

  async function placeOrder() {
    if (orderSubmitLock.current || createOrder.isPending) return
    if (!user) {
      requestCheckoutLogin()
      return
    }
    if (emailVerificationRequired) {
      toast.error('Please verify your email address before placing an order')
      return
    }
    orderSubmitLock.current = true
    try {
      const fingerprint = JSON.stringify({
        userId: user?.id || user?._id || null,
        items: quotePayload.items,
        address,
        couponCode: couponCode || undefined,
        paymentMethod,
      })
      const orderRequest = getOrderRequest(fingerprint)
      const order = await createOrder.mutateAsync({
        payload: {
          items: quotePayload.items,
          address,
          couponCode: couponCode || undefined,
          paymentMethod,
        },
        idempotencyKey: orderRequest.idempotencyKey,
      })
      sessionStorage.removeItem(PENDING_ORDER_KEY)
      if (paymentMethod === 'sslcommerz') {
        const attempt = await initiatePayment(
          {
            orderId: order._id,
            gateway: 'sslcommerz',
          },
          crypto.randomUUID(),
        )
        if (attempt.redirectUrl) {
          window.location.assign(attempt.redirectUrl)
          return
        }
        throw new Error('SSLCommerz redirect URL was not returned')
      }
      navigate('/order-success', {
        state: {
          order,
        },
      })
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to create order')
    } finally {
      orderSubmitLock.current = false
    }
  }

  async function validateCouponCode() {
    try {
      const result = await validateCoupon.mutateAsync({
        code: couponCode,
        subtotal: quote.data?.pricing.subtotal,
        guestPhone: address?.phone,
      })
      setCouponValidation({ type: 'success', message: `Coupon valid: ৳${result.discount} discount.` })
      toast.success(`Coupon valid: ৳${result.discount}`)
    } catch (error) {
      setCouponValidation({ type: 'error', message: error.response?.data?.message || 'Coupon invalid' })
      toast.error(error.response?.data?.message || 'Coupon invalid')
    }
  }

  if (user && cartLoading) {
    return (
      <div className="min-h-[60vh] bg-slate-50 px-4 py-10" role="status">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold text-slate-500">
            Preparing your saved cart...
          </p>
          <div className="mt-6 grid animate-pulse gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="h-72 rounded-3xl bg-white" />
            <div className="h-64 rounded-3xl bg-white" />
          </div>
        </div>
      </div>
    )
  }

  if (!items.length) {
    return (
      <div className="min-h-[60vh] bg-slate-50 px-4 py-16">
        <div className="mx-auto max-w-lg rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-12">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <ShoppingBag size={28} aria-hidden="true" />
          </div>
          <h1 className="mt-5 text-2xl font-black tracking-tight text-slate-950">
            Your cart is waiting
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Add something you love, then come back here to finish your order.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-800/15 transition hover:-translate-y-0.5 hover:bg-emerald-800"
          >
            Explore products
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(circle_at_14%_0%,_rgba(16,185,129,0.13),_transparent_34%),radial-gradient(circle_at_88%_8%,_rgba(14,165,233,0.10),_transparent_30%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/cart"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-2 text-sm font-bold text-slate-600 shadow-sm transition hover:border-emerald-200 hover:text-emerald-800"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to cart
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white/80 px-3.5 py-2 text-xs font-bold text-emerald-800 shadow-sm">
            <LockKeyhole size={14} aria-hidden="true" />
            Secure checkout
          </div>
        </div>

        <header className="mt-8 flex flex-col gap-6 lg:mt-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-emerald-700">
              <Sparkles size={14} aria-hidden="true" />
              Almost yours
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              Complete your order
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
              Add your delivery details and choose how you would like to pay.
            </p>
          </div>
          <ol
            aria-label="Checkout progress"
            className="grid list-none grid-cols-3 gap-2 rounded-2xl border border-slate-200/80 bg-white/75 p-2 shadow-sm sm:min-w-[390px] sm:gap-3 sm:p-2.5"
          >
            {['Cart', 'Delivery', 'Confirmation'].map((step, index) => {
              const isComplete = index === 0
              const isCurrent = index === 1
              return (
                <li
                  key={step}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`flex list-none min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-xs font-bold sm:px-3 ${
                    isCurrent
                      ? 'bg-emerald-700 text-white shadow-md shadow-emerald-900/15'
                      : isComplete
                        ? 'text-emerald-800'
                        : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                      isCurrent
                        ? 'bg-white/15 text-white'
                        : isComplete
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="truncate">{step}</span>
                </li>
              )
            })}
          </ol>
        </header>

      {emailVerificationRequired && (
        <div
          role="alert"
          className="mt-7 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-950 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div>
            <p className="font-bold">Email verification required</p>
            <p className="mt-1 leading-5 text-amber-900/80">
              Verify your email address before you can place this order.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/verify-email')}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2.5 font-bold text-amber-900 transition hover:bg-amber-100"
          >
            Verify email
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="mt-7 grid items-start gap-6 lg:mt-9 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-5">
          {user && addresses.length > 0 && (
            <section
              aria-labelledby="saved-addresses-heading"
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_14px_45px_rgba(15,23,42,0.05)] sm:p-6"
            >
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <MapPin size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="saved-addresses-heading" className="text-base font-black text-slate-950">
                    Saved addresses
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Choose a saved destination or enter a new one below.
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {addresses.map((saved) => {
                  const selected = address?._id === saved._id
                  return (
                    <button
                      key={saved._id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setAddress(saved)}
                      className={`group flex min-h-24 items-start gap-3 rounded-2xl border p-4 text-left transition ${
                        selected
                          ? 'border-emerald-500 bg-emerald-50/80 shadow-sm shadow-emerald-900/5'
                          : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
                      }`}
                    >
                      <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${selected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 group-hover:bg-emerald-100 group-hover:text-emerald-700'}`}>
                        <MapPin size={15} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {saved.label || saved.recipientName}
                          </span>
                          {saved.isDefault && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-500">
                              Default
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-slate-500">
                          {saved.recipientName} · {saved.fullAddress}
                        </span>
                      </span>
                      {selected && (
                        <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                          <Check size={12} aria-hidden="true" />
                          <span className="sr-only">Selected</span>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          <section
            aria-labelledby="delivery-address-heading"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_14px_45px_rgba(15,23,42,0.05)] sm:p-6"
          >
            <div className="mb-5 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <MapPin size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 id="delivery-address-heading" className="text-base font-black text-slate-950">
                  Delivery address
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Where should we deliver your order?
                </p>
              </div>
            </div>
            <div>
              <AddressForm
                onSubmit={submitAddress}
                requireEmail={!user}
                appearance="checkout"
              />
            </div>
          </section>

          <PaymentSelector
            value={paymentMethod}
            onChange={setPaymentMethod}
            enabledMethods={
              quote.data?.delivery?.enabledPaymentMethods ||
              ['cod', 'sslcommerz']
            }
          />

          <section
            aria-labelledby="coupon-heading"
            className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_14px_45px_rgba(15,23,42,0.05)] sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                <TicketPercent size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 id="coupon-heading" className="text-base font-black text-slate-950">
                  Have a promo code?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Apply a coupon to see your updated total.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <input
                value={couponCode}
                onChange={(event) => {
                  setCouponCode(event.target.value.toUpperCase())
                  setCouponValidation(null)
                }}
                aria-label="Coupon code"
                autoComplete="off"
                placeholder="Enter coupon code"
                className="h-12 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm font-bold uppercase tracking-wide text-slate-900 outline-none transition placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={validateCouponCode}
                disabled={!couponCode || !quote.data || validateCoupon.isPending}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {validateCoupon.isPending ? 'Checking...' : 'Apply code'}
                {!validateCoupon.isPending && <ArrowRight size={15} aria-hidden="true" />}
              </button>
            </div>
            {couponValidation && (
              <p
                role="status"
                className={`mt-3 text-sm font-semibold ${
                  couponValidation.type === 'error'
                    ? 'text-red-600'
                    : 'text-emerald-700'
                }`}
              >
                {couponValidation.message}
              </p>
            )}
            {quote.data?.coupon && (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm font-semibold text-emerald-800">
                <BadgeCheck size={17} aria-hidden="true" />
                {quote.data.coupon.code} applied · ৳{quote.data.pricing.discount} saved
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <OrderSummary quote={quote.data} items={items} />
          <button
            disabled={!address || quote.isLoading || !quote.data || createOrder.isPending || emailVerificationRequired}
            onClick={placeOrder}
            className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-base font-black text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-xl hover:shadow-emerald-900/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {createOrder.isPending ? 'Placing your order...' : 'Place order'}
            {!createOrder.isPending && (
              <ArrowRight
                size={18}
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-1"
              />
            )}
          </button>
          <div className="flex items-start gap-2 px-1 text-xs leading-5 text-slate-500">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
            <p>Your payment and personal information are protected.</p>
          </div>
          {quote.isError && (
            <p className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
              <CircleHelp size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              {quote.error?.response?.data?.message || 'Unable to calculate quote'}
            </p>
          )}
          {quote.isLoading && (
            <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600" role="status">
              Recalculating your checkout total...
            </p>
          )}
        </aside>
      </div>
      <div className="mt-8 flex items-center justify-center gap-2 border-t border-slate-200/70 pt-5 text-xs font-medium text-slate-400">
        <ShieldCheck size={14} aria-hidden="true" />
        Safe and secure shopping with BazaarBD
      </div>
      </div>
    </div>
  )
}
