import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useAdminCustomers, useAdminMutation } from '../hooks/useAdmin.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import { adminApi } from '../services/adminService.js'
import AdminPagination from '../components/AdminPagination.jsx'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import { Search, ShieldCheck, Users } from 'lucide-react'

export default function AdminCustomers() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editingCustomerId, setEditingCustomerId] = useState(null)
  const [customerForm, setCustomerForm] = useState({ name: '', email: '', phone: '' })
  const querySearch = useDebouncedValue(search)
  const { data, isLoading, isError, refetch } = useAdminCustomers({ search: querySearch || undefined, page, limit: 20 })
  const mutation = useAdminMutation(({ id, status }) => adminApi.updateCustomerStatus(id, status), ['admin-customers', 'admin-customer'])
  const updateMutation = useAdminMutation(
    ({ id, payload }) => adminApi.updateCustomer(id, payload),
    ['admin-customers', 'admin-customer'],
  )
  const deleteMutation = useAdminMutation(
    (id) => adminApi.deleteCustomer(id),
    ['admin-customers', 'admin-customer'],
  )

  function startEditing(customer) {
    setEditingCustomerId(customer._id)
    setCustomerForm({
      name: customer.name || '',
      email: customer.email || '',
      phone: customer.phone || '',
    })
  }

  function saveCustomer(event) {
    event.preventDefault()
    updateMutation.mutate(
      { id: editingCustomerId, payload: customerForm },
      {
        onSuccess: () => {
          setEditingCustomerId(null)
          toast.success('Customer updated')
        },
      },
    )
  }

  function deleteCustomer(customer) {
    if (!window.confirm(`Permanently delete ${customer.name}'s account?`)) return
    deleteMutation.mutate(customer._id, {
      onSuccess: () => {
        if (editingCustomerId === customer._id) setEditingCustomerId(null)
        toast.success('Customer deleted')
      },
    })
  }

  function renderCustomerActions(customer) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Link
          to={`/admin/customers/${customer._id}`}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
        >
          Details
        </Link>
        <Link
          to={`/admin/customers/${customer._id}#orders`}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50"
        >
          Order info
        </Link>
        <button
          type="button"
          onClick={() => startEditing(customer)}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
        >
          Edit
        </button>
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(
            {
              id: customer._id,
              status: customer.status === 'active' ? 'blocked' : 'active',
            },
            {
              onSuccess: () => toast.success(
                customer.status === 'active' ? 'Customer blocked' : 'Customer unblocked',
              ),
            },
          )}
          className={`inline-flex min-h-9 items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
            customer.status === 'active'
              ? 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-50'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-50'
          }`}
        >
          {customer.status === 'active' ? 'Block' : 'Unblock'}
        </button>
        <button
          type="button"
          disabled={deleteMutation.isPending}
          onClick={() => deleteCustomer(customer)}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 shadow-sm transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Account management" title="Customers" description="Find customer accounts, review activity, and safely manage account access." />
      {editingCustomerId && (
        <form onSubmit={saveCustomer} className="rounded-2xl border border-sky-200 bg-sky-50/60 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Edit customer</h2>
            <button type="button" onClick={() => setEditingCustomerId(null)} className="rounded-lg border bg-white px-3 py-1.5 text-sm">Cancel</button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium">Name
              <input required maxLength={120} value={customerForm.name} onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal" />
            </label>
            <label className="text-sm font-medium">Email
              <input required type="email" value={customerForm.email} onChange={(event) => setCustomerForm({ ...customerForm, email: event.target.value })} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal" />
              <span className="mt-1 block text-xs font-normal text-amber-800">Changing the email address resets its verification status.</span>
            </label>
            <label className="text-sm font-medium">Phone (optional)
              <input value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal" />
            </label>
          </div>
          <button disabled={updateMutation.isPending} className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {updateMutation.isPending ? 'Saving…' : 'Save customer'}
          </button>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-700"><Users size={18} /></div><div><p className="text-xs text-slate-400">Customers on page</p><p className="text-xl font-bold">{data?.items?.length || 0}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck size={18} /></div><div><p className="text-xs text-slate-400">Active</p><p className="text-xl font-bold">{(data?.items || []).filter((item) => item.status === 'active').length}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-red-50 text-red-700"><ShieldCheck size={18} /></div><div><p className="text-xs text-slate-400">Blocked</p><p className="text-xl font-bold">{(data?.items || []).filter((item) => item.status === 'blocked').length}</p></div></div></div>
      </div>
      <label className="block max-w-xl text-xs font-bold text-slate-600"><span>Search customers</span><span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Name, email or phone" className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm font-normal shadow-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" /></span></label>
      {isLoading ? <p role="status" className="rounded-xl bg-white p-6">Loading customers…</p> : isError ? <div role="alert" className="rounded-xl bg-white p-6 text-red-700">Unable to load customers. <button onClick={() => refetch()} className="underline">Try again</button></div> : <>
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="hidden bg-slate-50/80 text-xs uppercase tracking-[0.08em] text-slate-500 md:table-header-group">
                <tr>
                  <th scope="col" className="px-5 py-4 font-bold">Customer</th>
                  <th scope="col" className="hidden px-5 py-4 font-bold lg:table-cell">Email verification</th>
                  <th scope="col" className="hidden px-5 py-4 font-bold lg:table-cell">Joined</th>
                  <th scope="col" className="px-5 py-4 font-bold">Status</th>
                  <th scope="col" className="px-5 py-4 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items?.length ? data.items.map((customer) => (
                  <tr
                    key={customer._id}
                    className="block border-b border-slate-100 p-4 transition last:border-b-0 hover:bg-slate-50/70 md:table-row md:border-0 md:p-0"
                  >
                    <td className="block p-0 md:table-cell md:px-5 md:py-4">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/customers/${customer._id}`}
                          className="font-semibold text-emerald-900 transition hover:text-emerald-700 hover:underline"
                        >
                          {customer.name}
                        </Link>
                        <p className="mt-1 break-all text-sm text-slate-600">
                          {customer.email || 'No email address'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {customer.phone || 'No phone number'}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                            customer.emailVerified
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}>
                            {customer.emailVerified ? 'Email verified' : 'Email unverified'}
                          </span>
                          {customer.createdAt && (
                            <span className="text-xs text-slate-500">
                              Joined {new Date(customer.createdAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-5 py-4 lg:table-cell">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        customer.emailVerified
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}>
                        {customer.emailVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap px-5 py-4 text-slate-600 lg:table-cell">
                      {customer.createdAt
                        ? new Date(customer.createdAt).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="mt-3 block p-0 md:mt-0 md:table-cell md:px-5 md:py-4">
                      <span className="mr-2 text-xs font-semibold text-slate-500 md:hidden">Status</span>
                      <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${
                        customer.status === 'blocked'
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      }`}>
                        <span className={`size-1.5 rounded-full ${
                          customer.status === 'blocked' ? 'bg-rose-500' : 'bg-emerald-500'
                        }`} />
                        {customer.status}
                      </span>
                    </td>
                    <td className="mt-4 block p-0 md:mt-0 md:table-cell md:px-5 md:py-4">
                      <p className="mb-2 text-xs font-semibold text-slate-500 md:hidden">Actions</p>
                      {renderCustomerActions(customer)}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-14 text-center text-sm text-slate-500">
                      No customers match this search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
      </>}
    </div>
  )
}
