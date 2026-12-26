export function inclusiveDateEnd(value) {
  if (!value) return undefined
  const date = new Date(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    date.setUTCHours(23, 59, 59, 999)
  }
  return date
}
