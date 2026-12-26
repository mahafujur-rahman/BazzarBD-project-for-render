export function assertPaymentProvider(provider) {
  for (const method of ['initiate', 'verifyCallback']) {
    if (typeof provider?.[method] !== 'function') {
      throw new Error(`Payment provider must implement ${method}`)
    }
  }
}
