import { expect, test } from '@playwright/test'
import { createServer } from 'vite'
import { resolve } from 'node:path'

let viteServer
let storefrontUrl

test.beforeAll(async () => {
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

test('public storefront navigation adapts to desktop and mobile', async ({
  page,
}) => {
  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname.endsWith('/auth/refresh')) {
      await route.fulfill({ status: 401, json: { success: false } })
      return
    }
    if (pathname.endsWith('/categories')) {
      await route.fulfill({
        json: {
          success: true,
          message: 'Categories retrieved',
          data: [
            {
              _id: 'category-1',
              name: 'Phones',
              slug: 'phones',
              status: 'active',
            },
          ],
        },
      })
      return
    }
    if (pathname.endsWith('/products/featured')) {
      await route.fulfill({
        json: { success: true, message: 'Featured products retrieved', data: [] },
      })
      return
    }
    await route.fulfill({
      json: {
        success: true,
        message: 'Products retrieved',
        data: {
          items: [],
          pagination: { page: 1, limit: 12, total: 0, pages: 0 },
        },
      },
    })
  })

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(storefrontUrl)
  await expect(
    page.getByRole('heading', { name: 'Find what you need, all in one shop.' }),
  ).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Categories' })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  const openMenu = page.getByRole('button', { name: 'Open menu' })
  await expect(openMenu).toBeVisible()
  await openMenu.click()
  const mobileNavigation = page.getByRole('navigation', { name: 'Mobile' })
  await expect(mobileNavigation.getByRole('link', { name: 'Phones' })).toBeVisible()
  await mobileNavigation.getByRole('link', { name: 'Phones' }).click()
  await expect(page).toHaveURL(/\/products\?category=category-1/)
  await expect(page.getByRole('combobox', { name: 'Category' })).toHaveValue(
    'category-1',
  )
})
