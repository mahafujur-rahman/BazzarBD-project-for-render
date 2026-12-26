import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Boxes, Package, Plus, Search } from 'lucide-react'
import { useAdminCategories, useAdminMutation, useAdminProducts } from '../hooks/useAdmin.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import { adminApi } from '../services/adminService.js'
import AdminTable from '../components/AdminTable.jsx'
import AdminPagination from '../components/AdminPagination.jsx'
import AdminPageHeader from '../components/AdminPageHeader.jsx'

export default function AdminProducts() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebouncedValue(search)
  const filters = { search: debouncedSearch || undefined, status: status || undefined, category: category || undefined, page, limit: 20 }
  const { data, isLoading, isError, refetch } = useAdminProducts(filters)
  const { data: categories = [] } = useAdminCategories()
  const archive = useAdminMutation((id) => adminApi.archiveProduct(id), ['admin-products'])
  const statusMutation = useAdminMutation(({ id, status: nextStatus }) => adminApi.updateProductStatus(id, nextStatus), ['admin-products'])

  const columns = [
    { key: 'name', label: 'Product', render: (product) => <div className="flex items-center gap-3">{product.images?.[0]?.url && <img src={product.images[0].url} alt="" className="h-11 w-11 rounded object-cover" />}{product.name}</div> },
    { key: 'category', label: 'Category', render: (product) => product.category?.name || '—' },
    { key: 'status', label: 'Status', render: (product) => <span className={`rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${product.status === 'active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : product.status === 'draft' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>{product.status}</span> },
    { key: 'stock', label: 'Available stock', render: (product) => {
      const available = (product.variants || []).reduce((sum, variant) => sum + variant.stockOnHand - variant.reservedQty, 0)
      return <span className={available <= 0 ? 'font-semibold text-red-700' : ''}>{available}</span>
    } },
    { key: 'actions', label: 'Actions', render: (product) => <div className="flex flex-wrap items-center gap-3">
      <Link to={`/admin/products/${product._id}/edit`} className="font-medium text-emerald-800">Edit</Link>
      <select aria-label={`Set ${product.name} status`} value={product.status} disabled={statusMutation.isPending} onChange={(event) => statusMutation.mutate({ id: product._id, status: event.target.value }, { onSuccess: () => toast.success('Product status updated'), onError: (error) => toast.error(error.response?.data?.message || 'Unable to update product status') })} className="rounded border px-2 py-1">
        <option value="draft">Draft</option><option value="active">Published</option>
      </select>
      <button type="button" disabled={archive.isPending || product.status === 'archived'} onClick={() => { if (window.confirm(`Archive ${product.name}?`)) archive.mutate(product._id, { onSuccess: () => toast.success('Product archived') }) }} className="text-red-700 disabled:opacity-50">Archive</button>
    </div> },
  ]

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Catalog" title="Products" description="Manage catalog content and publication status. Adjust stock in Inventory." action={<Link to="/admin/products/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white shadow-lg shadow-emerald-900/10 hover:bg-emerald-900"><Plus size={18} /> New product</Link>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-700"><Package size={18} /></div><div><p className="text-xs text-slate-400">Total on page</p><p className="text-xl font-bold text-slate-950">{data?.items?.length || 0}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Boxes size={18} /></div><div><p className="text-xs text-slate-400">Published</p><p className="text-xl font-bold text-slate-950">{(data?.items || []).filter((item) => item.status === 'active').length}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700"><Boxes size={18} /></div><div><p className="text-xs text-slate-400">Draft</p><p className="text-xl font-bold text-slate-950">{(data?.items || []).filter((item) => item.status === 'draft').length}</p></div></div></div>
      </div>
      <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="text-xs font-bold text-slate-600">Search<span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Name or slug" className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" /></span></label>
        <label className="text-xs font-bold text-slate-600">Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"><option value="">All statuses</option><option value="draft">Draft</option><option value="active">Published</option><option value="archived">Archived</option></select></label>
        <label className="text-xs font-bold text-slate-600">Category<select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"><option value="">All categories</option>{categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
      </div>
      {isLoading ? <p role="status" className="rounded-xl bg-white p-6">Loading products…</p> : isError ? <div role="alert" className="rounded-xl bg-white p-6 text-red-700">Unable to load products. <button onClick={() => refetch()} className="underline">Try again</button></div> : (
        <>
          <AdminTable columns={columns} rows={data?.items || []} emptyMessage="No products match these filters." />
          <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
