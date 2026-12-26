import Order from '../models/Order.js'
import { emailService } from './emailService.js'

export function createOrderStatusNotificationService(dependencies = {}) {
  const OrderModel = dependencies.OrderModel || Order
  const sendEmail =
    dependencies.sendOrderStatusEmail || emailService.sendOrderStatusEmail
  const logger = dependencies.logger || console
  const now = dependencies.now || (() => new Date())

  async function notify(order, historyEntry) {
    const orderId = order.id || order._id
    let notificationStatus = 'sent'
    let notificationError = ''
    let notificationSentAt

    try {
      if (!order.customerSnapshot?.email) {
        throw new Error('Customer email is unavailable')
      }
      await sendEmail({
        to: order.customerSnapshot.email,
        order,
        historyEntry,
      })
      notificationSentAt = now()
    } catch (error) {
      notificationStatus = 'failed'
      notificationError = String(error?.message || 'Email delivery failed').slice(0, 500)
      logger.error('Order status email delivery failed', {
        orderNumber: order.orderNumber,
        status: historyEntry.status,
        error: notificationError,
      })
    }

    try {
      const result = await OrderModel.updateOne(
        {
          _id: orderId,
          'statusHistory._id': historyEntry._id,
        },
        {
          $set: {
            'statusHistory.$.notificationStatus': notificationStatus,
            'statusHistory.$.notificationSentAt': notificationSentAt,
            'statusHistory.$.notificationError': notificationError,
          },
        },
      )
      if (result.modifiedCount !== 1) {
        logger.error('Could not persist order status email outcome', {
          orderNumber: order.orderNumber,
          status: historyEntry.status,
        })
      }
    } catch (error) {
      logger.error('Could not persist order status email outcome', {
        orderNumber: order.orderNumber,
        status: historyEntry.status,
        error: error?.message || 'Database update failed',
      })
    }
  }

  return { notify }
}
