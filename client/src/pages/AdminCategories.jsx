import { useState } from 'react'
import { toast } from 'sonner'
import { useAdminCategories, useAdminMutation } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'
import AdminCategoryForm from '../components/AdminCategoryForm.jsx'
import AdminTable from '../components/AdminTable.jsx'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import { FolderTree, Layers3 } from 'lucide-react'

export default function AdminCategories() {
  const [editing, setEditing] = useState(null)
  const { data = [], isLoading, isError, refetch } = useAdminCategories()
  const archive = useAdminMutation((id) => adminApi.archiveCategory(id), ['admin-categories', 'admin-products'])
  const status = useAdminMutation(({ id, nextStatus }) => adminApi.updateCategoryStatus(id, nextStatus), ['admin-categories', 'admin-products'])

  const parentName = (category) => {
    const parentId = category.parentCategory?._id || category.parentCategory
    return data.find((entry) => entry._id === parentId)?.name || 'Top level'
  }
  const columns = [
    { key: 'name', label: 'Category', render: (category) => <div className="flex items-center gap-3">{category.image?.url && <img src={category.image.url} alt="" className="h-10 w-10 rounded object-cover" />}<div><p className="font-medium">{category.name}</p><p className="text-xs text-slate-500">{category.slug}</p></div></div> },
    { key: 'parent', label: 'Parent', render: parentName },
    { key: 'sortOrder', label: 'Sort order' },
    { key: 'status', label: 'Status', render: (category) => <select aria-label={`${category.name} status`} value={category.status} disabled={status.isPending || category.status === 'archived'} onChange={(event) => status.mutate({ id: category._id, nextStatus: event.target.value }, { onSuccess: () => toast.success('Category status updated') })} className="rounded border px-2 py-1"><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></select> },
    { key: 'actions', label: 'Actions', render: (category) => <div className="flex gap-3"><button type="button" onClick={() => setEditing(category)} className="font-medium text-emerald-800">Edit</button><button type="button" disabled={category.status === 'archived' || archive.isPending} onClick={() => { if (window.confirm(`Archive ${category.name}? Products keep their existing category reference.`)) archive.mutate(category._id, { onSuccess: () => { toast.success('Category archived'); if (editing?._id === category._id) setEditing(null) } }) }} className="text-red-700 disabled:opacity-50">Archive</button></div> },
  ]

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Catalog structure" title="Categories" description="Organize top-level categories and subcategories. Archiving preserves product history." />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Layers3 size={18} /></div><div><p className="text-xs text-slate-400">Categories</p><p className="text-xl font-bold">{data.length}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-700"><FolderTree size={18} /></div><div><p className="text-xs text-slate-400">Top level</p><p className="text-xl font-bold">{data.filter((item) => !item.parentCategory).length}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-violet-700"><Layers3 size={18} /></div><div><p className="text-xs text-slate-400">Active</p><p className="text-xl font-bold">{data.filter((item) => item.status === 'active').length}</p></div></div></div>
      </div>
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
        <AdminCategoryForm category={editing} categories={data} onDone={() => setEditing(null)} />
      </div>
      {isLoading ? <p role="status" className="rounded-xl bg-white p-6">Loading categories…</p> : isError ? <div role="alert" className="rounded-xl bg-white p-6 text-red-700">Unable to load categories. <button onClick={() => refetch()} className="underline">Try again</button></div> : <AdminTable columns={columns} rows={data} emptyMessage="No categories yet." />}
    </div>
  )
}
