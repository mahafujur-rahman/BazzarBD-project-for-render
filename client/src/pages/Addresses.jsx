import { useState } from 'react'
import {
  BadgeCheck,
  Building2,
  CircleAlert,
  House,
  Mail,
  MapPin,
  MapPinned,
  MessageSquareText,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import AccountNavigation from '../components/AccountNavigation.jsx'
import AccountPageShell from '../components/AccountPageShell.jsx'
import AddressForm from '../components/AddressForm.jsx'
import { useAddresses } from '../hooks/useAddresses.js'

function AddressDetail({ icon: Icon, label, value, className = '' }) {
  if (!value) return null

  return (
    <div className={`flex min-w-0 items-start gap-2.5 ${className}`}>
      <Icon size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">
          {label}
        </p>
        <p className="mt-0.5 break-words text-sm font-medium leading-5 text-slate-700">
          {value}
        </p>
      </div>
    </div>
  )
}

export default function Addresses() {
  const { addresses, add, update, remove, isLoading, isError } = useAddresses()
  const [editingId, setEditingId] = useState(null)

  async function saveAddress(action, onSuccess) {
    try {
      await action()
      toast.success('Address saved')
      onSuccess?.()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save address')
    }
  }

  async function deleteAddress(id) {
    try {
      await remove(id)
      setEditingId((currentId) => currentId === id ? null : currentId)
      toast.success('Address deleted')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to delete address')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-[65vh] bg-slate-50 px-4 py-10 sm:px-6" role="status">
        <div className="mx-auto max-w-7xl">
          <AccountNavigation />
          <p className="text-sm font-semibold text-slate-500">Loading saved addresses…</p>
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            {[1, 2].map((item) => (
              <div key={item} className="animate-pulse rounded-3xl border border-slate-200 bg-white p-6">
                <div className="h-5 w-1/3 rounded bg-slate-100" />
                <div className="mt-5 h-16 rounded-2xl bg-slate-100" />
                <div className="mt-4 h-10 w-1/2 rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-7xl">
          <AccountNavigation />
          <div className="mx-auto mt-8 max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.07)]">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <CircleAlert size={25} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-black text-slate-950">
            We couldn’t load your addresses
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
      </div>
    )
  }

  return (
    <AccountPageShell
      eyebrow="Your destinations"
      title="Saved addresses"
      description="Keep your delivery details ready for a faster, smoother checkout."
      icon={MapPinned}
      maxWidth="max-w-7xl"
      action={
        addresses.length < 10 ? (
          <a
            href="#add-address"
            className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/15 sm:self-auto"
          >
            <Plus size={17} aria-hidden="true" />
            Add address
          </a>
        ) : null
      }
    >

        {addresses.length === 0 ? (
          <section className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white/80 px-5 py-10 text-center sm:py-14">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
              <MapPin size={24} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-black text-slate-950">
              No saved addresses yet
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Add a delivery address below to make your next checkout quicker.
            </p>
          </section>
        ) : (
          <section aria-labelledby="address-list-heading" className="mt-8">
            <div className="mb-4 flex items-center gap-2">
              <House size={17} className="text-emerald-700" aria-hidden="true" />
              <h2 id="address-list-heading" className="text-sm font-black text-slate-800">
                Your address book
              </h2>
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              {addresses.map((address) => {
                const title = address.label || address.recipientName
                const isEditing = editingId === address._id

                return (
                  <article
                    key={address._id}
                    className={`overflow-hidden rounded-3xl border bg-white shadow-[0_14px_45px_rgba(15,23,42,0.055)] transition ${
                      address.isDefault
                        ? 'border-emerald-200'
                        : 'border-slate-200/80'
                    }`}
                  >
                    <div className={`p-5 sm:p-6 ${address.isDefault ? 'bg-gradient-to-br from-emerald-50/80 to-white' : ''}`}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${
                            address.isDefault
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {address.label?.toLowerCase().includes('work')
                              ? <Building2 size={20} aria-hidden="true" />
                              : <House size={20} aria-hidden="true" />}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-base font-black text-slate-950">
                                {title}
                              </h3>
                              {address.isDefault && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-800">
                                  <BadgeCheck size={12} aria-hidden="true" />
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-500">
                              Added to your delivery destinations
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            aria-label={isEditing ? `Cancel editing ${title}` : `Edit ${title}`}
                            aria-expanded={isEditing}
                            onClick={() => setEditingId(isEditing ? null : address._id)}
                            className={`grid h-9 w-9 place-items-center rounded-xl transition ${
                              isEditing
                                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-800'
                            }`}
                          >
                            {isEditing
                              ? <X size={17} aria-hidden="true" />
                              : <Pencil size={16} aria-hidden="true" />}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${title}`}
                            onClick={() => deleteAddress(address._id)}
                            className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-x-4 gap-y-4 border-t border-slate-200/70 pt-4 sm:grid-cols-2">
                        <AddressDetail icon={UserRound} label="Recipient" value={address.recipientName} />
                        <AddressDetail icon={Phone} label="Phone" value={address.phone} />
                        <AddressDetail icon={Mail} label="Email" value={address.email} />
                        <AddressDetail
                          icon={MapPinned}
                          label="Area"
                          value={[address.area, address.upazila, address.district, address.division]
                            .filter(Boolean)
                            .join(', ')}
                        />
                        <AddressDetail
                          icon={MapPin}
                          label="Full address"
                          value={address.fullAddress}
                          className="sm:col-span-2"
                        />
                        <AddressDetail icon={Building2} label="Postal code" value={address.postalCode} />
                        <AddressDetail
                          icon={MessageSquareText}
                          label="Delivery instructions"
                          value={address.deliveryInstructions}
                        />
                      </div>
                    </div>

                    {isEditing && (
                      <div className="border-t border-slate-100 bg-slate-50/70 p-5 sm:p-6">
                        <h4 className="mb-4 text-sm font-black text-slate-900">
                          Edit address details
                        </h4>
                        <AddressForm
                          key={address._id}
                          defaultValues={address}
                          appearance="management"
                          submitLabel="Update address"
                          onSubmit={(payload) => saveAddress(
                            () => update({ id: address._id, payload }),
                            () => setEditingId(null),
                          )}
                        />
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        )}

        <section
          id="add-address"
          aria-labelledby="add-address-heading"
          className="mt-8 scroll-mt-6 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_14px_45px_rgba(15,23,42,0.055)]"
        >
          <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
              <Plus size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 id="add-address-heading" className="text-base font-black text-slate-950">
                Add a new address
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Save another place for convenient delivery.
              </p>
            </div>
          </div>
          <div className="p-5 sm:p-6">
            {addresses.length < 10 ? (
              <AddressForm
                appearance="management"
                onSubmit={(payload) => saveAddress(() => add(payload))}
              />
            ) : (
              <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                <CircleAlert size={17} aria-hidden="true" />
                You can save up to 10 addresses.
              </p>
            )}
          </div>
        </section>

        <p className="mt-5 flex items-center justify-center gap-2 text-xs font-medium text-slate-400">
          <ShieldCheck size={14} className="text-emerald-700" aria-hidden="true" />
          Your saved addresses are private to your account.
        </p>
    </AccountPageShell>
  )
}
