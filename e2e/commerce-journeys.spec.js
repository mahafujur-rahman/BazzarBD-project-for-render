import { test, expect } from '@playwright/test'
import { createServer } from 'vite'
import { resolve } from 'node:path'

const apiUrl = process.env.E2E_API_URL
const customerEmail = process.env.E2E_CUSTOMER_EMAIL
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD
const adminEmail = process.env.E2E_ADMIN_EMAIL
const adminPassword = process.env.E2E_ADMIN_PASSWORD
const isolatedE2E = process.env.E2E_TEST_ONLY === '1'
let viteServer
let storefrontUrl = process.env.E2E_BASE_URL

test.beforeAll(async () => {
  if (storefrontUrl) return
  const clientRoot = resolve(process.cwd(), 'client')
  viteServer = await createServer({
    root: clientRoot,
    configFile: resolve(clientRoot, 'vite.config.js'),
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  })
  await viteServer.listen()
  storefrontUrl = `http://127.0.0.1:${viteServer.httpServer.address().port}`
})

test.afterAll(async () => {
  await viteServer?.close()
})

async function goto(page, path) {
  await page.goto(new URL(path, storefrontUrl).toString())
}

async function login(page, email, password) {
  await goto(page, '/login')
  await page.getByLabel(/Email or Bangladesh mobile/i).fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: /login/i }).click()
  await expect(page).not.toHaveURL(/\/login$/)
}

async function addGuestCartItem(page) {
  const item = JSON.parse(process.env.E2E_GUEST_CART_ITEM || 'null')
  if (!item?.productId || !item?.variantId) {
    test.skip(true, 'Requires E2E_GUEST_CART_ITEM JSON for a synthetic product variant')
  }
  await page.addInitScript((cartItem) => {
    localStorage.setItem('ecommerce_guest_cart', JSON.stringify([cartItem]))
  }, { ...item, quantity: item.quantity || 1 })
}

async function fillDeliveryAddress(page) {
  await page.getByLabel('Recipient name').fill('Synthetic Test Buyer')
  await page.getByLabel('Phone').fill('01712345678')
  await page.getByLabel('Division').fill('Dhaka')
  await page.getByLabel('District').fill('Dhaka')
  await page.getByLabel('Upazila').fill('Dhanmondi')
  await page.getByLabel('Area').fill('Dhanmondi')
  await page.getByLabel('Full address').fill('Synthetic E2E delivery address')
  await page.getByRole('button', { name: 'Save address' }).click()
  await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible()
}

async function getCouponUsage(request, code) {
  const loginResponse = await request.post(`${apiUrl}/auth/login`, {
    data: { identifier: adminEmail, password: adminPassword },
  })
  expect(loginResponse.ok()).toBe(true)
  const loginBody = await loginResponse.json()
  const token = loginBody.data.accessToken
  const couponsResponse = await request.get(`${apiUrl}/admin/coupons`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  expect(couponsResponse.ok()).toBe(true)
  const couponsBody = await couponsResponse.json()
  const coupon = couponsBody.data.find((entry) => entry.code === code.toUpperCase())
  expect(coupon).toBeTruthy()
  return coupon.usedCount
}

test('storefront home renders and links to the catalog', async ({ page }) => {
  await goto(page, '/')
  await expect(page.getByRole('heading', { name: 'Shop Bangladesh-wide' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/products')
})

test('guest COD checkout reserves a synthetic cart and creates an order', async ({ page }) => {
  test.skip(!isolatedE2E, 'Set E2E_TEST_ONLY=1 only for a dedicated synthetic test environment')
  await addGuestCartItem(page)
  await goto(page, '/checkout')
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()
  await fillDeliveryAddress(page)
  await expect(page.getByLabel('Cash on Delivery')).toBeChecked()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible()
  await expect(page.getByText(/Order number:/)).toBeVisible()
  await expect(page.getByText(/Save this access token for guest lookup:/)).toBeVisible()
})

test('customer online sandbox checkout starts a sandbox payment', async ({ page }) => {
  test.skip(
    !isolatedE2E || !customerEmail || !customerPassword || !apiUrl || process.env.E2E_PAYMENT_SANDBOX !== '1',
    'Requires a synthetic customer cart and SSLCommerz sandbox configuration',
  )
  await login(page, customerEmail, customerPassword)
  await goto(page, '/checkout')
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()
  await fillDeliveryAddress(page)
  await page.getByLabel('SSLCommerz').check()
  const initiationResponse = page.waitForResponse(
    (response) => response.url() === `${apiUrl}/payments/initiate` && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Place order' }).click()
  const payment = await (await initiationResponse).json()
  expect(payment.success).toBe(true)
  expect(payment.data.redirectUrl).toMatch(/^https:\/\/sandbox\.sslcommerz\.com\//)
})

test('admin creates and publishes a product with a synthetic image', async ({ page }) => {
  test.skip(
    !isolatedE2E || !adminEmail || !adminPassword || !process.env.E2E_CATEGORY_ID || !process.env.E2E_IMAGE_FIXTURE,
    'Requires synthetic admin, active category, image fixture and isolated upload provider',
  )
  await login(page, adminEmail, adminPassword)
  await goto(page, '/admin/products')
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible()
  const unique = Date.now()
  await page.getByPlaceholder('Name').fill(`Synthetic E2E Product ${unique}`)
  await page.getByPlaceholder('Slug').fill(`synthetic-e2e-product-${unique}`)
  await page.getByPlaceholder('Description').fill('Synthetic product created by browser QA')
  await page.getByPlaceholder('Short description').fill('Synthetic browser QA item')
  await page.getByPlaceholder('Brand').fill('E2E')
  await page.locator('select').nth(0).selectOption(process.env.E2E_CATEGORY_ID)
  await page.locator('select').nth(1).selectOption('active')
  await page.getByPlaceholder('Variants JSON').fill(JSON.stringify([
    { sku: `E2E-${unique}`, price: 100, stockOnHand: 5, reservedQty: 0, lowStockThreshold: 1, isActive: true },
  ]))
  await page.locator('input[type="file"]').setInputFiles(process.env.E2E_IMAGE_FIXTURE)
  await expect(page.getByText('Images uploaded')).toBeVisible()
  await page.getByRole('button', { name: 'Create product' }).click()
  await expect(page.getByText('Product created')).toBeVisible()
})

test('admin fulfills a synthetic COD order and adds tracking', async ({ page }) => {
  test.skip(
    !isolatedE2E || !adminEmail || !adminPassword || !process.env.E2E_PROCESSING_ORDER_ID,
    'Requires a synthetic processing COD order',
  )
  await login(page, adminEmail, adminPassword)
  const orderId = process.env.E2E_PROCESSING_ORDER_ID
  await goto(page, `/admin/orders/${orderId}`)
  await expect(page.getByRole('heading', { name: /BD-/ })).toBeVisible()
  const statusResponse = page.waitForResponse(
    (response) => response.url().endsWith(`/admin/orders/${orderId}/status`) && response.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: 'shipped' }).click()
  expect((await statusResponse).status()).toBe(200)
  const trackingResponse = page.waitForResponse(
    (response) => response.url().endsWith(`/admin/orders/${orderId}/tracking`) && response.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: 'Set tracking' }).click()
  expect((await trackingResponse).status()).toBe(200)
})

test('customer sees order tracking and submits an eligible review', async ({ page }) => {
  test.skip(
    !isolatedE2E || !customerEmail || !customerPassword || !process.env.E2E_DELIVERED_ORDER_ID || !process.env.E2E_TRACKING_NUMBER,
    'Requires a delivered synthetic order with a tracking number and no existing review',
  )
  await login(page, customerEmail, customerPassword)
  await goto(page, `/orders/${process.env.E2E_DELIVERED_ORDER_ID}`)
  await expect(page.getByText(/delivered/i).first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Shipment tracking' })).toContainText(process.env.E2E_TRACKING_NUMBER)
  await page.getByPlaceholder('Review title').fill('Synthetic E2E review')
  await page.getByPlaceholder('Your review').fill('Synthetic review submitted by automated QA.')
  await page.getByRole('button', { name: 'Submit review' }).click()
  await expect(page.getByText('Review submitted for moderation')).toBeVisible()
})

test('coupon is validated and applied to checkout order with usage recorded', async ({ page }) => {
  test.skip(
    !isolatedE2E || !customerEmail || !customerPassword || !adminEmail || !adminPassword || !apiUrl || !process.env.E2E_COUPON_CODE,
    'Requires synthetic customer/admin accounts, customer cart and active coupon',
  )
  const code = process.env.E2E_COUPON_CODE
  const usageBefore = await getCouponUsage(page.request, code)
  await login(page, customerEmail, customerPassword)
  await goto(page, '/checkout')
  await fillDeliveryAddress(page)
  await page.getByLabel('Coupon code').fill(code)
  await page.getByRole('button', { name: 'Validate coupon' }).click()
  await expect(page.getByText(/Coupon valid:/)).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible()
  await expect.poll(() => getCouponUsage(page.request, code)).toBe(usageBefore + 1)
})
