import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAdminInventory, useAdminInventoryMovements, useAdminMutation } from '../hooks/useAdmin.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import { adminApi } from '../services/adminService.js'
import AdminTable from '../components/AdminTable.jsx'
import AdminPagination from '../components/AdminPagination.jsx'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import { Boxes, PackageMinus, Search, Warehouse } from 'lucide-react'

const adjustmentSchema = z.object({
  quantity: z.number().int(),
  reason: z.string().trim().min(3, 'Enter a reason for this stock change').max(500),
})

export default function AdminInventory() {
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const searchTerm = useDebouncedValue(search)
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useAdminInventory({ search: searchTerm || undefined, filter: filter || undefined, page, limit: 20 })
  const movements = useAdminInventoryMovements({ productId: selected?.productId })
  const mutation = useAdminMutation((payload) => adminApi.adjustInventory(payload), ['admin-inventory', 'admin-inventory-movements'])
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { quantity: 1, reason: '' },
  })
  const showAdjust = (row) => {
    setSelected(row)
    reset({ quantity: 1, reason: '' })
  }
  const submitAdjustment = (values) => {
    if (values.quantity === 0 && selected.reservedQty > 0) {
      setError('quantity', {
        message: 'Reserved stock cannot be removed',
      })
      return
    }
    mutation.mutate({
      productId: selected.productId,
      variantId: selected.variantId,
      quantity: values.quantity,
      reason: values.reason,
    }, {
    onSuccess: () => {
      toast.success('Stock adjustment recorded')
      setSelected(null)
      reset({ quantity: 1, reason: '' })
      refetch?.()
      movements.refetch?.()
    },
    })
  }
  const columns = [
    { key: 'productName', label: 'Product' },
    { key: 'sku', label: 'SKU' },
    { key: 'stockOnHand', label: 'On hand' },
    { key: 'reservedQty', label: 'Reserved' },
    { key: 'available', label: 'Available', render: (row) => <span className={row.available <= 0 ? 'font-semibold text-red-700' : row.available <= row.lowStockThreshold ? 'font-medium text-amber-700' : ''}>{row.available}</span> },
    { key: 'adjustment', label: 'Adjustment', render: (row) => <button type="button" onClick={() => showAdjust(row)} className="rounded border px-3 py-1.5 font-medium text-emerald-800">Adjust stock</button> },
  ]

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Stock control" title="Inventory" description="Available stock is on-hand stock minus active reservations." />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-700"><Warehouse size={18} /></div><div><p className="text-xs text-slate-400">Variants on page</p><p className="text-xl font-bold">{data?.items?.length || 0}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700"><Boxes size={18} /></div><div><p className="text-xs text-slate-400">Low stock</p><p className="text-xl font-bold">{(data?.items || []).filter((row) => row.available > 0 && row.available <= row.lowStockThreshold).length}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-red-50 text-red-700"><PackageMinus size={18} /></div><div><p className="text-xs text-slate-400">Out of stock</p><p className="text-xl font-bold">{(data?.items || []).filter((row) => row.available <= 0).length}</p></div></div></div>
      </div>
      <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-2">
        <label className="text-xs font-bold text-slate-600">Search product<span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" /></span></label>
        <label className="text-xs font-bold text-slate-600">Stock view<select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"><option value="">All stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></label>
      </div>
      {selected && <form onSubmit={handleSubmit(submitAdjustment)} className="grid gap-3 rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm sm:grid-cols-3">
        <div className="sm:col-span-3"><h2 className="font-semibold">Adjust {selected.productName} · {selected.sku}</h2><p className="text-sm text-slate-600">Enter a positive or negative adjustment. Enter 0 to set on-hand stock to zero. Reserved stock cannot be removed.</p></div>
        <label className="text-sm">Stock change<input type="number" step="1" {...register('quantity', { valueAsNumber: true })} className="mt-1 w-full rounded border px-3 py-2" />{errors.quantity && <span className="text-red-700">{errors.quantity.message}</span>}</label>
        <label className="text-sm sm:col-span-2">Reason<input {...register('reason')} placeholder="e.g. supplier delivery or damage count" className="mt-1 w-full rounded border px-3 py-2" />{errors.reason && <span className="text-red-700">{errors.reason.message}</span>}</label>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <button disabled={mutation.isPending} className="rounded-lg bg-emerald-800 px-4 py-2 text-white disabled:opacity-50">{mutation.isPending ? 'Saving…' : 'Record adjustment'}</button>
          <button type="button" onClick={() => setSelected(null)} className="rounded-lg border bg-white px-4 py-2">Cancel</button>
        </div>
        {selected.reservedQty > 0 && (
          <p className="text-xs text-amber-700 sm:col-span-3">
            Stock cannot be set to zero while reserved units remain.
          </p>
        )}
      </form>}
      {isLoading ? <p role="status" className="rounded-xl bg-white p-6">Loading inventory…</p> : isError ? <div role="alert" className="rounded-xl bg-white p-6 text-red-700">Unable to load inventory. <button onClick={() => refetch()} className="underline">Try again</button></div> : <>
        <AdminTable columns={columns} rows={data?.items || []} rowKey={(row) => `${row.productId}-${row.variantId}`} emptyMessage="No variants match this stock view." />
        <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
      </>}
      <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <div><h2 className="text-lg font-semibold">Movement history</h2><p className="text-sm text-slate-500">Recent stock changes and reservation movements.</p></div>
        {movements.isLoading ? <p role="status">Loading movements…</p> : movements.isError ? <p role="alert" className="text-red-700">Unable to load movement history.</p> : movements.data?.length ? <div className="divide-y">{movements.data.map((movement) => <article key={movement._id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><div><p className="font-medium capitalize">{movement.type} · {movement.product?.name || 'Product'} · {movement.quantity} units</p><p className="text-slate-500">{movement.note || 'No note'} · SKU variant {String(movement.variantId).slice(-6)}</p><p className="text-xs text-slate-500">{movement.stockOnHandBefore} → {movement.stockOnHandAfter} on hand · {movement.reservedQtyBefore} → {movement.reservedQtyAfter} reserved</p></div><time className="text-slate-500">{new Date(movement.createdAt).toLocaleString()}</time></article>)}</div> : <p className="py-4 text-sm text-slate-500">No inventory movements found.</p>}
      </section>
    </div>
  )
}
