import { test, expect } from '@playwright/test'

test.describe('Homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
  })

  test('should load homepage with hero section', async ({ page }) => {
    await expect(page.locator('h1.hero-title')).toBeVisible()
    await expect(page.locator('text=Solusi Digital untuk Kebutuhan Bisnis Anda')).toBeVisible()
  })

  test('should have navigation links', async ({ page }) => {
    await expect(page.getByRole('menuitem', { name: 'Beranda' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Kategori' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Katalog' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Tentang' })).toBeVisible()
  })

  test('should have search input', async ({ page }) => {
    await expect(page.locator('form.hero-search input.search-input')).toBeVisible()
  })

  test('should navigate to catalog section', async ({ page }) => {
    await page.getByRole('menuitem', { name: 'Katalog' }).click()
    await expect(page.locator('#katalog')).toBeInViewport()
  })

  test('hero search carries the keyword to the catalog', async ({ page }) => {
    await page.locator('form.hero-search input.search-input').fill('Panduan')
    await page.getByRole('button', { name: 'Cari Produk' }).click()
    await page.waitForURL('**/katalog?search=Panduan')
    await expect(page.locator('.product-card:has-text("Panduan Digital Marketing UMKM")')).toBeVisible()
  })

  test('konsultasi CTA scrolls to the inquiry form', async ({ page }) => {
    await page.getByRole('link', { name: 'Minta Konsultasi' }).first().click()
    await expect(page.locator('#kontak')).toBeInViewport()
    await expect(page.getByLabel(/Nama Lengkap/)).toBeVisible()
  })
})

test.describe('Catalog Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/katalog')
    await page.waitForLoadState('networkidle')
  })

  test('should display category filter', async ({ page }) => {
    await expect(page.locator('.category-list')).toBeVisible()
    await expect(page.locator('button.category-pill:has-text("Semua")')).toBeVisible()
    await expect(page.locator('button.category-pill:has-text("Ebook")')).toBeVisible()
  })

  test('should display products', async ({ page }) => {
    await expect(page.locator('.product-grid')).toBeVisible()
    await expect(page.locator('.product-card').first()).toBeVisible()
  })

  test('should filter products by category', async ({ page }) => {
    const all = await page.locator('.product-card').count()
    await page.click('button.category-pill:has-text("Ebook")')
    await expect.poll(async () => page.locator('.product-card').count()).toBeGreaterThan(0)
    await expect.poll(async () => page.locator('.product-card').count()).toBeLessThan(all)
  })

  test('should search products', async ({ page }) => {
    await page.locator('.search-bar input.search-input').fill('Panduan')
    await expect(page.locator('.product-card:has-text("Panduan Digital Marketing UMKM")').first()).toBeVisible()
  })

  test('should navigate to product detail', async ({ page }) => {
    await page.click('.product-card >> a.product-link')
    await expect(page.locator('.product-detail')).toBeVisible()
  })
})

test.describe('Product Detail Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/produk/ebook-1')
    await page.waitForLoadState('networkidle')
  })

  test('should display product info', async ({ page }) => {
    await expect(page.locator('h1.product-title-detail')).toContainText('Panduan Digital Marketing UMKM')
    await expect(page.locator('.product-price-main')).toContainText('Rp')
  })

  test('should have detail tabs', async ({ page }) => {
    await expect(page.locator('button.detail-tab:has-text("Ringkasan")')).toBeVisible()
    await expect(page.locator('button.detail-tab:has-text("Alur Pemesanan")')).toBeVisible()
    await expect(page.locator('button.detail-tab:has-text("Detail Lengkap")')).toBeVisible()
  })

  test('should switch tabs', async ({ page }) => {
    await page.click('button.detail-tab:has-text("Alur Pemesanan")')
    await expect(page.locator('.flow-steps')).toBeVisible()
    await expect(page.locator('.revision-policy')).toBeVisible()
  })

  test('should show DEMO badge', async ({ page }) => {
    await expect(page.locator('.demo-badge-large, .demo-notice').first()).toBeVisible()
  })

  test('inquiry form submits and shows a reference code (demo mode)', async ({ page }) => {
    await page.evaluate(async () => {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ])
    })
    await page.getByLabel(/Nama Lengkap/).fill('Tester E2E')
    await page.getByLabel(/^Email/).fill('tester@contoh.id')
    await page.getByLabel(/Ceritakan Kebutuhan/).fill('Saya ingin konsultasi kebutuhan pemasaran untuk usaha saya.')
    await page.getByRole('button', { name: 'Kirim Permintaan' }).click()
    await expect(page.getByText('Permintaan Terkirim')).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.inquiry-reference')).toContainText('INQ-')
  })

  test('inquiry form shows validation messages', async ({ page }) => {
    await page.getByRole('button', { name: 'Kirim Permintaan' }).click()
    await expect(page.locator('.field-error').first()).toBeVisible()
  })
})

test.describe('Responsive Design', () => {
  test('should work on mobile viewport (390px)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.nav-links')).toBeVisible()
    await expect(page.locator('.category-list')).toBeVisible()
  })

  test('should work on tablet viewport (768px)', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto('/katalog')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.product-grid')).toBeVisible()
  })

  test('should work on desktop viewport (1280px)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/katalog')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.product-grid')).toBeVisible()
  })
})

test.describe('Empty State', () => {
  test('should show empty state when search has no results', async ({ page }) => {
    await page.goto('/katalog')
    await page.waitForLoadState('networkidle')

    await page.locator('.search-bar input.search-input').fill('kata-kunci-yang-tidak-ada-xyz')
    await expect(page.locator('.empty-state')).toBeVisible()
    await expect(page.locator('.empty-state h3')).toContainText('Belum ada produk tersedia')
  })
})
