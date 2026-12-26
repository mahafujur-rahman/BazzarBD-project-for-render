export const ORDER_STATUS_LABELS = {
  pending: 'Order received',
  confirmed: 'Order accepted',
  processing: 'Ready to ship',
  shipped: 'Handed over to courier',
  out_for_delivery: 'Ready for delivery',
  completed: 'Order completed',
  cancelled: 'Order cancelled',
  returned: 'Order returned',
}

export const ORDER_TRACKING_STAGES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'completed',
]

export function getOrderStatusLabel(
  status,
  paymentMethod,
  paymentStatus,
) {
  if (status === 'delivered') {
    if (paymentMethod === 'cod' && paymentStatus === 'paid') {
      return 'Handover & payment completed'
    }
    if (paymentMethod === 'sslcommerz') {
      return 'Handover & delivery completed'
    }
    return 'Delivered'
  }
  return ORDER_STATUS_LABELS[status] || status || 'Unknown'
}
