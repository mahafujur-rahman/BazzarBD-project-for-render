import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Clock3,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  UserRound,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAdminCustomer, useAdminMutation } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'

function formatDate(value, includeTime = false) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not recorded'
  return new Intl.DateTimeFormat(
    'en-BD',
    includeTime
      ? { dateStyle: 'medium', timeStyle: 'short' }
      : { dateStyle: 'medium' },
  ).format(date)
}

function formatMoney(value, currency = 'BDT') {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : 'BDT'
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency: safeCurrency,
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatStatus(value) {
  if (!value) return 'Unknown'
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function statusTone(value) {
  if (['active', 'paid', 'completed', 'delivered', 'verified'].includes(value)) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800'
  }
  if (['blocked', 'cancelled', 'failed', 'returned'].includes(value)) {
    return 'border-rose-200 bg-rose-50 text-rose-800'
  }
  if (['pending', 'unverified', 'processing', 'shipped'].includes(value)) {
    return 'border-amber-200 bg-amber-50 text-amber-800'
  }
  if (value === 'refunded') {
    return 'border-violet-200 bg-violet-50 text-violet-800'
  }
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

function StatusBadge({ value, label }) {
  const normalized = String(value || '').toLowerCase()
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${statusTone(normalized)}`}>
      {label || formatStatus(value)}
    </span>
  )
}

function SectionHeading({ icon: Icon, eyebrow, title, description }) {
  return (
    <div className="flex items-start gap-3">
      {Icon && (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
          <Icon size={19} aria-hidden="true" />
        </span>
      )}
      <div>
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-0.5 text-lg font-black text-slate-950">{title}</h2>
        {description && <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>}
      </div>
    </div>
  )
}

function DetailField({ icon: Icon, label, children }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
      <dt className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        {Icon && <Icon size={14} aria-hidden="true" />}
        {label}
      </dt>
      <dd className="mt-1.5 break-words text-sm font-semibold text-slate-900">
        {children || 'Not provided'}
      </dd>
    </div>
  )
}

function MetricCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-1 truncate text-xl font-black text-slate-950">{value}</p>
          {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
        </div>
      </div>
    </div>
  )
}

function LoadingCustomerDetails() {
  return (
    <div role="status" aria-label="Loading customer details" className="space-y-5">
      <div className="h-52 animate-pulse rounded-3xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
    </div>
  )
}

function AddressCard({ address }) {
  const location = [
    address.area,
    address.upazila,
    address.district,
    address.division,
    address.postalCode,
  ].filter(Boolean).join(', ')

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-slate-900">
            {address.label || 'Saved address'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {address.recipientName || 'Recipient not provided'}
            {address.phone ? ` · ${address.phone}` : ''}
          </p>
        </div>
        {address.isDefault && (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
            Default
          </span>
        )}
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-700">
        {address.fullAddress || 'Street address not provided'}
      </p>
      {location && <p className="mt-1 text-xs leading-5 text-slate-500">{location}</p>}
      {address.deliveryInstructions && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
          Delivery instructions: {address.deliveryInstructions}
        </p>
      )}
    </article>
  )
}

function OrderCard({ order }) {
  const items = order.items || []
  const history = order.statusHistory || []
  const address = order.shippingAddress || {}

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Order
          </p>
          <Link
            to={`/admin/orders/${order._id}`}
            className="mt-1 inline-block break-all text-base font-black text-emerald-900 hover:text-emerald-700 hover:underline"
          >
            {order.orderNumber || order._id}
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarDays size={13} aria-hidden="true" />
            Placed {formatDate(order.createdAt, true)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={order.orderStatus} />
          <StatusBadge value={order.paymentStatus} />
        </div>
      </div>

      <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3 sm:p-5">
        <DetailField icon={CreditCard} label="Payment method">
          {order.paymentMethod === 'sslcommerz'
            ? 'SSLCommerz prepaid'
            : order.paymentMethod === 'cod'
              ? 'Cash on delivery'
              : formatStatus(order.paymentMethod)}
        </DetailField>
        <DetailField icon={WalletCardsIcon} label="Payment status">
          <StatusBadge value={order.paymentStatus} />
        </DetailField>
        <DetailField icon={ShoppingBag} label="Order total">
          {formatMoney(order.pricing?.grandTotal, order.pricing?.currency)}
        </DetailField>
      </div>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-2">
        <section>
          <h3 className="text-sm font-bold text-slate-900">
            Items ({items.length})
          </h3>
          {items.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {items.map((item, index) => (
                <li
                  key={`${item.variantId || item.productSlug || item.productName}-${index}`}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  {item.image?.url ? (
                    <img
                      src={item.image.url}
                      alt=""
                      className="size-12 shrink-0 rounded-lg border border-slate-100 object-cover"
                    />
                  ) : (
                    <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                      <ShoppingBag size={18} aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-slate-800">
                      {item.productName || 'Product'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Qty {item.quantity ?? '—'} · {formatMoney(item.unitPrice, order.pricing?.currency)} each
                    </p>
                    {item.sku && (
                      <p className="mt-0.5 text-[11px] text-slate-400">SKU {item.sku}</p>
                    )}
                  </div>
                  <p className="shrink-0 text-sm font-bold text-slate-900">
                    {formatMoney(item.lineTotal, order.pricing?.currency)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No item details recorded.</p>
          )}
        </section>

        <section className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <MapPin size={16} className="text-emerald-700" aria-hidden="true" />
            Delivery address
          </h3>
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {address.recipientName || 'Recipient not provided'}
          </p>
          {address.phone && (
            <p className="mt-1 text-sm text-slate-600">{address.phone}</p>
          )}
          {address.email && (
            <p className="mt-1 break-all text-sm text-slate-600">{address.email}</p>
          )}
          <p className="mt-2 text-sm leading-6 text-slate-700">
            {address.fullAddress || 'Address not provided'}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {[
              address.area,
              address.upazila,
              address.district,
              address.division,
              address.postalCode,
            ].filter(Boolean).join(', ')}
          </p>
          {address.deliveryInstructions && (
            <p className="mt-3 text-xs leading-5 text-slate-600">
              Delivery instructions: {address.deliveryInstructions}
            </p>
          )}
          {order.tracking?.trackingNumber && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3 text-xs">
              <p className="font-bold text-slate-700">Courier tracking</p>
              {order.tracking.carrier && <p className="mt-1">{order.tracking.carrier}</p>}
              <p className="mt-1 break-all">{order.tracking.trackingNumber}</p>
            </div>
          )}
        </section>
      </div>

      {history.length > 0 && (
        <details className="border-t border-slate-100 px-4 py-4 sm:px-5">
          <summary className="cursor-pointer text-sm font-bold text-slate-800 marker:text-emerald-700">
            Status history ({history.length} updates)
          </summary>
          <ol className="mt-4 space-y-4 border-l-2 border-emerald-100 pl-4">
            {history.map((entry, index) => (
              <li key={`${entry._id || entry.at}-${index}`} className="relative">
                <span className="absolute -left-[22px] top-1 size-2.5 rounded-full border-2 border-emerald-600 bg-white" />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-sm font-semibold text-slate-800">
                    {formatStatus(entry.status)}
                  </p>
                  <p className="text-xs text-slate-500">{formatDate(entry.at, true)}</p>
                </div>
                {entry.actor && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Updated by {entry.actorId?.name || entry.actor}
                  </p>
                )}
                {entry.note && (
                  <p className="mt-2 text-sm leading-5 text-slate-600">{entry.note}</p>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  )
}

const WalletCardsIcon = CreditCard

export default function AdminCustomerDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { data, isLoading, isError, refetch } = useAdminCustomer(id)
  const [form, setForm] = useState({ name: '', email: '', phone: '' })
  const updateMutation = useAdminMutation(
    ({ customerId, payload }) => adminApi.updateCustomer(customerId, payload),
    ['admin-customers', 'admin-customer'],
  )
  const statusMutation = useAdminMutation(
    ({ customerId, status }) => adminApi.updateCustomerStatus(customerId, status),
    ['admin-customers', 'admin-customer'],
  )
  const deleteMutation = useAdminMutation(
    (customerId) => adminApi.deleteCustomer(customerId),
    ['admin-customers', 'admin-customer'],
  )

  useEffect(() => {
    if (!data?.customer) return
    setForm({
      name: data.customer.name || '',
      email: data.customer.email || '',
      phone: data.customer.phone || '',
    })
  }, [data?.customer])

  useEffect(() => {
    if (!location.hash) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView?.({ block: 'start' })
  }, [data, location.hash])

  if (isLoading) return <LoadingCustomerDetails />
  if (isError || !data?.customer) {
    return (
      <div role="alert" className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <p className="font-bold text-rose-800">Unable to load this customer.</p>
        <p className="mt-1 text-sm text-slate-500">Check the connection and try again.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-900"
        >
          Try again
        </button>
      </div>
    )
  }

  const customer = data.customer
  const orders = data.orders || []
  const addresses = customer.addresses || []
  const totalOrderValue = orders.reduce(
    (total, order) => total + (Number(order.pricing?.grandTotal) || 0),
    0,
  )
  const paidOrders = orders.filter((order) => order.paymentStatus === 'paid').length
  const initials = customer.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'U'

  function saveCustomer(event) {
    event.preventDefault()
    updateMutation.mutate(
      { customerId: id, payload: form },
      { onSuccess: () => toast.success('Customer updated') },
    )
  }

  function deleteCustomer() {
    if (!window.confirm(`Permanently delete ${customer.name}'s account?`)) return
    deleteMutation.mutate(id, {
      onSuccess: () => {
        toast.success('Customer deleted')
        navigate('/admin/customers', { replace: true })
      },
    })
  }

  return (
    <div className="space-y-6">
      <Link
        to="/admin/customers"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-emerald-800"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to customers
      </Link>

      <header className="relative overflow-hidden rounded-3xl border border-emerald-950/10 bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-800 text-white shadow-[0_20px_50px_rgba(15,23,42,0.16)]">
        <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border-[36px] border-white/5" />
        <div className="relative flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            {customer.avatar ? (
              <img
                src={customer.avatar}
                alt={`${customer.name}'s profile`}
                className="size-20 shrink-0 rounded-2xl border border-white/20 object-cover shadow-lg sm:size-24"
              />
            ) : (
              <div className="grid size-20 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-2xl font-black text-white shadow-lg sm:size-24">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">
                Customer account
              </p>
              <h1 className="mt-1 break-words text-2xl font-black tracking-tight sm:text-3xl">
                {customer.name}
              </h1>
              <p className="mt-1 break-all text-sm text-emerald-50/80">
                {customer.email || customer.phone || 'No contact information'}
              </p>
              <p className="mt-2 text-xs text-emerald-100/70">
                Customer ID · {customer._id}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <StatusBadge value={customer.status} />
            <StatusBadge
              value={customer.emailVerified ? 'verified' : 'unverified'}
              label={customer.emailVerified ? 'Email verified' : 'Email unverified'}
            />
            <StatusBadge
              value={customer.phoneVerified ? 'verified' : 'unverified'}
              label={customer.phoneVerified ? 'Phone verified' : 'Phone unverified'}
            />
          </div>
        </div>
      </header>

      <section aria-label="Customer summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={ShoppingBag}
          label="Total orders"
          value={orders.length}
          detail="Orders associated with this account"
        />
        <MetricCard
          icon={CreditCard}
          label="Paid orders"
          value={paidOrders}
          detail="Payment status verified as paid"
        />
        <MetricCard
          icon={BadgeCheck}
          label="Total order value"
          value={formatMoney(totalOrderValue)}
          detail="Sum of recorded order totals"
        />
        <MetricCard
          icon={MapPin}
          label="Saved addresses"
          value={addresses.length}
          detail="Delivery addresses on this account"
        />
      </section>

      <section
        id="history"
        className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6"
      >
        <SectionHeading
          icon={UserRound}
          eyebrow="Account details"
          title="User history"
          description="Profile, verification, and account activity details."
        />
        <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <DetailField icon={UserRound} label="Full name">{customer.name}</DetailField>
          <DetailField icon={Mail} label="Email address">{customer.email}</DetailField>
          <DetailField icon={Phone} label="Phone number">{customer.phone}</DetailField>
          <DetailField icon={ShieldCheck} label="Account role">{formatStatus(customer.role)}</DetailField>
          <DetailField icon={BadgeCheck} label="Email verification">
            <StatusBadge
              value={customer.emailVerified ? 'verified' : 'unverified'}
              label={customer.emailVerified ? 'Verified' : 'Unverified'}
            />
          </DetailField>
          <DetailField icon={Phone} label="Phone verification">
            <StatusBadge
              value={customer.phoneVerified ? 'verified' : 'unverified'}
              label={customer.phoneVerified ? 'Verified' : 'Unverified'}
            />
          </DetailField>
          <DetailField icon={CalendarDays} label="Member since">
            {formatDate(customer.createdAt)}
          </DetailField>
          <DetailField icon={CalendarDays} label="Profile last updated">
            {formatDate(customer.updatedAt, true)}
          </DetailField>
          <DetailField icon={Clock3} label="Last login">
            {formatDate(customer.lastLoginAt, true)}
          </DetailField>
        </dl>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          icon={MapPin}
          eyebrow="Delivery information"
          title="Saved addresses"
          description={`${addresses.length} saved address${addresses.length === 1 ? '' : 'es'} on this customer profile.`}
        />
        {addresses.length ? (
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {addresses.map((address, index) => (
              <AddressCard
                key={address._id || `${address.label || 'address'}-${index}`}
                address={address}
              />
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-500">
            No saved addresses are associated with this account.
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          icon={UserRound}
          eyebrow="Account management"
          title="Update customer information"
          description="Edit the profile contact details used by the customer account."
        />
        <form onSubmit={saveCustomer} className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700">
            Name
            <input
              required
              maxLength={120}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Phone
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <button
            disabled={updateMutation.isPending}
            className="min-h-11 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 sm:justify-self-start xl:col-span-3"
          >
            {updateMutation.isPending ? 'Saving changes…' : 'Save changes'}
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <SectionHeading
          icon={ShieldCheck}
          eyebrow="Security"
          title="Account access and recovery"
          description="Manage customer account availability."
        />
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={statusMutation.isPending}
            onClick={() => statusMutation.mutate({
              customerId: id,
              status: customer.status === 'active' ? 'blocked' : 'active',
            }, {
              onSuccess: () => toast.success(
                customer.status === 'active' ? 'Customer blocked' : 'Customer unblocked',
              ),
            })}
            className={`min-h-10 rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
              customer.status === 'active'
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {statusMutation.isPending
              ? 'Updating…'
              : customer.status === 'active'
                ? 'Block customer'
                : 'Unblock customer'}
          </button>
          <button
            type="button"
            disabled={deleteMutation.isPending}
            onClick={deleteCustomer}
            className="min-h-10 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleteMutation.isPending ? 'Deleting…' : 'Delete customer'}
          </button>
        </div>
      </section>

      <section
        id="orders"
        className="scroll-mt-24 space-y-4 rounded-3xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            icon={ShoppingBag}
            eyebrow="Purchase history"
            title="Order info"
            description="Order items, delivery details, payment information, and status history."
          />
          <p className="shrink-0 text-sm font-semibold text-slate-600">
            {orders.length} order{orders.length === 1 ? '' : 's'}
          </p>
        </div>
        {orders.length ? (
          <div className="space-y-4">
            {orders.map((order) => (
              <OrderCard key={order._id} order={order} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No orders recorded for this customer.
          </p>
        )}
      </section>
    </div>
  )
}
