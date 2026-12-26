import crypto from 'crypto'
import { assertPaymentProvider } from '../providerContract.js'

function safeText(value, max = 255) {
  return String(value || '').trim().slice(0, max)
}

function verifyHash(payload, storePassword) {
  if (!payload.verify_sign && !payload.verify_key) return true
  if (!payload.verify_sign || !payload.verify_key) return false

  const values = {}
  for (const key of String(payload.verify_key).split(',')) {
    if (payload[key] !== undefined) values[key] = payload[key]
  }
  values.store_passwd = crypto
    .createHash('md5')
    .update(storePassword)
    .digest('hex')

  const hashString = Object.keys(values)
    .sort()
    .map((key) => `${key}=${values[key]}`)
    .join('&')
  const expected = crypto
    .createHash('md5')
    .update(hashString)
    .digest('hex')
  return expected === payload.verify_sign
}

function sanitizedValidation(result) {
  return {
    status: result.status,
    tran_id: result.tran_id,
    val_id: result.val_id,
    amount: result.amount,
    currency_type: result.currency_type,
    currency_amount: result.currency_amount,
    bank_tran_id: result.bank_tran_id,
    card_type: result.card_type,
    card_issuer: result.card_issuer,
    card_brand: result.card_brand,
    card_issuer_country: result.card_issuer_country,
    card_issuer_country_code: result.card_issuer_country_code,
    validated_on: result.validated_on,
    gw_version: result.gw_version,
    APIConnect: result.APIConnect,
  }
}

export function createSslCommerzProvider({
  env,
  fetchImpl = fetch,
} = {}) {
  const baseUrl = env.sslCommerz.sandbox
    ? 'https://sandbox.sslcommerz.com'
    : 'https://securepay.sslcommerz.com'

  function assertConfigured() {
    if (!env.sslCommerz.storeId || !env.sslCommerz.storePassword) {
      throw new Error('SSLCommerz credentials are not configured')
    }
  }

  async function initiate({ order, attempt, customer }) {
    assertConfigured()
    const email = safeText(customer.email, 50)
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('SSLCommerz requires a valid customer email')
    }
    const itemCount = order.items.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0,
    )
    const body = new URLSearchParams({
      store_id: env.sslCommerz.storeId,
      store_passwd: env.sslCommerz.storePassword,
      total_amount: String(attempt.amount),
      currency: attempt.currency,
      tran_id: attempt.transactionId,
      success_url: env.sslCommerz.successUrl,
      fail_url: env.sslCommerz.failUrl,
      cancel_url: env.sslCommerz.cancelUrl,
      ipn_url: env.sslCommerz.ipnUrl,
      cus_name: safeText(customer.name, 100),
      cus_email: email,
      cus_phone: safeText(customer.phone, 20),
      cus_add1: safeText(order.shippingAddress.fullAddress, 255),
      cus_city: safeText(order.shippingAddress.district, 100),
      cus_postcode: safeText(order.shippingAddress.postalCode, 20),
      cus_country: 'Bangladesh',
      shipping_method: 'Courier',
      num_of_item: String(itemCount),
      product_name: safeText(
        order.items.map((item) => item.productName).join(', '),
        255,
      ),
      product_category: 'ecommerce',
      product_profile: 'physical-goods',
    })

    const response = await fetchImpl(`${baseUrl}/gwprocess/v4/api.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    if (!response.ok) {
      throw new Error('SSLCommerz initiation request failed')
    }
    const result = await response.json()
    if (result.status !== 'SUCCESS' || !result.GatewayPageURL) {
      throw new Error(result.failedreason || 'SSLCommerz initiation failed')
    }

    return {
      redirectUrl: result.GatewayPageURL,
      sessionKey: result.sessionkey,
      metadata: {
        status: result.status,
        sessionkey: result.sessionkey,
        redirectUrl: result.GatewayPageURL,
      },
    }
  }

  async function verifyCallback({ payload, expected }) {
    assertConfigured()
    if (
      payload.status !== 'VALID' &&
      payload.status !== 'VALIDATED'
    ) {
      return {
        verified: false,
        verificationStatus: 'failed',
        reason: 'Callback status is not valid',
      }
    }
    if (!verifyHash(payload, env.sslCommerz.storePassword)) {
      return {
        verified: false,
        verificationStatus: 'mismatch',
        reason: 'Callback signature mismatch',
      }
    }

    if (
      !payload.val_id ||
      !payload.tran_id ||
      !payload.amount ||
      !payload.currency
    ) {
      return {
        verified: false,
        verificationStatus: 'failed',
        reason: 'Incomplete callback payload',
      }
    }

    const url = new URL(
      `${baseUrl}/validator/api/validationserverAPI.php`,
    )
    url.search = new URLSearchParams({
      val_id: payload.val_id,
      store_id: env.sslCommerz.storeId,
      store_passwd: env.sslCommerz.storePassword,
      v: '1',
      format: 'json',
    })

    const response = await fetchImpl(url)
    if (!response.ok) {
      throw new Error('SSLCommerz validation request failed')
    }
    const validation = await response.json()
    const validStatus =
      validation.status === 'VALID' || validation.status === 'VALIDATED'
    const validationIdMatches =
      String(validation.val_id || '').trim() === String(payload.val_id).trim()
    const amountMatches =
      Number(validation.amount) === Number(expected.amount)
    const currencyMatches =
      String(validation.currency_type || validation.currency || '').toUpperCase() ===
      expected.currency
    const transactionMatches =
      String(validation.tran_id).trim() === expected.transactionId

    if (
      !validStatus ||
      !validationIdMatches ||
      !amountMatches ||
      !currencyMatches ||
      !transactionMatches
    ) {
      return {
        verified: false,
        verificationStatus: 'mismatch',
        reason: 'Server-to-server validation mismatch',
        metadata: sanitizedValidation(validation),
      }
    }

    return {
      verified: true,
      verificationStatus: 'verified',
      metadata: sanitizedValidation(validation),
    }
  }

  const provider = { initiate, verifyCallback }
  assertPaymentProvider(provider)
  return provider
}
