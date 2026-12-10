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
    await expect(page.locator('nav a[href="#kategori"]')).toBeVisible()
    await expect(page.locator('nav a[href="#katalog"]')).toBeVisible()
    await expect(page.locator('nav a[href="#tentang"]')).toBeVisible()
  })

  test('should have search input', async ({ page }) => {
    await expect(page.locator('input.search-input')).toBeVisible()
  })

  test('should navigate to catalog page', async ({ page }) => {
    await page.click('a[href="#katalog"]')
    await expect(page.locator('#katalog')).toBeInViewport()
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
    await page.click('button.category-pill:has-text("Ebook")')
    await expect(page.locator('.product-card')).toHaveCountGreaterThan(0)
  })

  test('should search products', async ({ page }) => {
    await page.fill('input.search-input', 'Panduan')
    await page.press('input.search-input', 'Enter')
    await expect(page.locator('.product-card:has-text("Panduan")')).toBeVisible()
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
    await expect(page.locator('.demo-badge-large, .demo-notice')).toBeVisible()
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
  test('should show empty state for category without products', async ({ page }) => {
    await page.goto('/kategori/ai-automation')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.empty-state')).toBeVisible()
    await expect(page.locator('.empty-state h3')).toContainText('Tidak ada produk')
  })
})