import mongoose from 'mongoose'

export const ORDER_TRANSITIONS = Object.freeze({
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered'],
  delivered: ['completed', 'returned'],
  completed: ['returned'],
  cancelled: [],
  returned: [],
})

export const ORDER_STATUS_VALUES = Object.freeze(
  Object.keys(ORDER_TRANSITIONS),
)

export function createOrderStatusHistoryEntry({
  previousStatus = null,
  status,
  actor,
  actorId,
  note,
  at,
  notificationStatus = 'pending',
}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    previousStatus,
    status,
    actor: String(actor),
    actorId: actorId ||
      (mongoose.Types.ObjectId.isValid(actor) ? actor : null),
    note: String(note || '').trim(),
    at,
    notificationStatus,
  }
}
