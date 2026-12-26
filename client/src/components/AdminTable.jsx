export default function AdminTable({
  columns,
  rows = [],
  rowKey = '_id',
  emptyMessage = 'No records found.',
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
      <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50/80 text-xs uppercase tracking-[0.08em] text-slate-500">
          <tr>
            {columns.map((column) => (
              <th className="px-5 py-4 font-bold" key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length ? rows.map((row) => (
            <tr key={typeof rowKey === 'function' ? rowKey(row) : row[rowKey]} className="align-middle transition hover:bg-slate-50/70">
              {columns.map((column) => (
                <td className="px-5 py-4" key={column.key}>
                  {column.render ? column.render(row) : row[column.key] ?? '—'}
                </td>
              ))}
            </tr>
          )) : (
            <tr>
              <td className="px-5 py-14 text-center text-slate-500" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  )
}
