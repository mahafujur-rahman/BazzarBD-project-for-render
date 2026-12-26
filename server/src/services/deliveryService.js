import StoreSettings from '../models/StoreSettings.js'
import { ApiError } from '../utils/ApiError.js'

const DEFAULT_DELIVERY = Object.freeze({
  deliveryFee: 60,
  estimatedDaysMin: 2,
  estimatedDaysMax: 3,
  enabledPaymentMethods: ['cod', 'sslcommerz'],
})

export function createDeliveryService(dependencies = {}) {
  const StoreSettingsModel = dependencies.StoreSettingsModel || StoreSettings

  async function quoteDelivery() {
    const settings = await StoreSettingsModel.findOne().lean()
    const quote = {
      deliveryFee: Number(settings?.deliveryFee ?? DEFAULT_DELIVERY.deliveryFee),
      estimatedDaysMin: Number(
        settings?.deliveryDaysMin ?? DEFAULT_DELIVERY.estimatedDaysMin,
      ),
      estimatedDaysMax: Number(
        settings?.deliveryDaysMax ?? DEFAULT_DELIVERY.estimatedDaysMax,
      ),
      enabledPaymentMethods: settings?.enabledPaymentMethods
        ? [...settings.enabledPaymentMethods]
        : [...DEFAULT_DELIVERY.enabledPaymentMethods],
    }

    if (
      !Number.isInteger(quote.deliveryFee) ||
      quote.deliveryFee < 0 ||
      !Number.isInteger(quote.estimatedDaysMin) ||
      quote.estimatedDaysMin < 1 ||
      !Number.isInteger(quote.estimatedDaysMax) ||
      quote.estimatedDaysMax < quote.estimatedDaysMin ||
      quote.enabledPaymentMethods.length < 1 ||
      quote.enabledPaymentMethods.some(
        (method) => !['cod', 'sslcommerz'].includes(method),
      )
    ) {
      throw new ApiError(503, 'Delivery pricing is not configured correctly')
    }

    return quote
  }

  return { quoteDelivery }
}

const deliveryService = createDeliveryService()

export const quoteDelivery = deliveryService.quoteDelivery
