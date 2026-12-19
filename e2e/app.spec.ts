import { test, expect, type Page } from '@playwright/test'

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

  test('contact CTA opens the consultation dialog (no always-visible form)', async ({ page }) => {
    await expect(page.locator('.inquiry-form')).toHaveCount(0)
    await page.getByRole('button', { name: 'Hubungi Kami' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByLabel(/Nama Lengkap/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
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

  test('card Pesan Sekarang button opens the order dialog', async ({ page }) => {
    await expect(page.locator('.inquiry-form')).toHaveCount(0)
    await page
      .locator('.product-card:has-text("Panduan Digital Marketing UMKM")')
      .getByRole('button', { name: /Pesan/ })
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Formulir Pesanan' })).toBeVisible()
    // Ebook: ringkasan paket/harga tampil sebelum kirim; hanya nama/email/WhatsApp yang diminta.
    await expect(page.locator('.inquiry-order-summary')).toBeVisible()
    await expect(page.locator('.inquiry-order-summary')).toContainText('Harga:')
    await expect(page.getByLabel(/Nama Bisnis/)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('undangan digital card opens invitation order dialog without print fields', async ({ page }) => {
    await page
      .locator('.product-card:has-text("Desain Undangan Digital Pernikahan")')
      .getByRole('button', { name: /Pesan/ })
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.locator('.inquiry-order-summary')).toContainText('Ringkasan pilihan')
    await expect(page.locator('.inquiry-order-summary')).toContainText('tidak termasuk pencetakan')
    await expect(page.getByLabel(/Jenis acara/)).toBeVisible()
    await expect(page.getByLabel(/Nama yang dicantumkan/)).toBeVisible()
    await expect(page.getByLabel(/Alamat pengiriman/)).toHaveCount(0)
    await expect(page.getByLabel(/Nama Bisnis/)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('website card opens website order dialog with package summary and no credential fields', async ({
    page,
  }) => {
    await page
      .locator('.product-card:has-text("Landing Page UMKM Responsif")')
      .getByRole('button', { name: /Pesan/ })
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.locator('.inquiry-order-summary')).toContainText('Ringkasan paket')
    await expect(page.locator('.inquiry-order-summary')).toContainText('Harga:')
    await expect(page.locator('.inquiry-order-summary')).toContainText('Jangan kirim kata sandi')
    await expect(page.getByLabel(/Nama usaha\/brand/)).toBeVisible()
    await expect(page.getByLabel(/Tujuan website/)).toBeVisible()
    await expect(page.getByLabel(/Status domain/)).toBeVisible()
    await expect(page.getByLabel(/Kata sandi/)).toHaveCount(0)
    await expect(page.getByLabel(/Nama Bisnis/)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('Product Detail Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/produk/panduan-digital-marketing-umkm')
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

  test('ebook product hides the form until Beli Sekarang opens the order dialog', async ({ page }) => {
    await expect(page.locator('.inquiry-form')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Lihat Alur Pemesanan' })).toBeVisible()
    await expect(page.getByText('Harga tetap dengan alur pemesanan standar')).toBeVisible()
    await page.getByRole('button', { name: /Beli Sekarang/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByLabel(/Nama lengkap/)).toBeVisible()
    await expect(page.getByLabel(/Nomor WhatsApp/)).toBeVisible()
  })

  test('standard product action opens the ordering flow', async ({ page }) => {
    await page.getByRole('button', { name: 'Lihat Alur Pemesanan' }).click()
    await expect(page.locator('.flow-steps')).toBeVisible()
  })

  test('shows a friendly not-found state for an unknown slug', async ({ page }) => {
    await page.goto('/produk/slug-yang-tidak-ada')
    await expect(page.getByText('Produk tidak ditemukan')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Kembali ke Katalog' })).toBeVisible()
  })
})

test.describe('Consultation Product Detail', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/produk/audit-digital-strategi-30-hari')
    await page.waitForLoadState('networkidle')
  })

  test('shows the consultation CTA; the form appears only after clicking it', async ({ page }) => {
    await expect(page.locator('.product-consultation-detail')).toHaveText('Butuh konsultasi')
    await expect(page.locator('.inquiry-form')).toHaveCount(0)
    await page.getByRole('button', { name: /Minta Konsultasi/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByLabel(/Topik \/ fokus/)).toBeVisible()
    await expect(page.getByLabel(/Preferensi jadwal/)).toBeVisible()
  })

  test('inquiry form submits and shows a reference code and WIB time (demo mode)', async ({ page }) => {
    await page.evaluate(async () => {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ])
    })
    await page.getByRole('button', { name: /Minta Konsultasi/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByLabel(/Nama Lengkap/).fill('Tester E2E')
    await page.getByLabel(/^Email/).fill('tester@contoh.id')
    await page.getByLabel(/Topik \/ fokus/).fill('Audit digital dan strategi pemasaran')
    await page.getByLabel(/Preferensi jadwal/).selectOption({ index: 4 })
    await page.getByLabel(/Ceritakan Kebutuhan/).fill('Saya ingin konsultasi kebutuhan audit digital untuk usaha saya.')
    await page.getByRole('button', { name: 'Kirim Permintaan' }).click()
    await expect(page.getByText('Permintaan Terkirim')).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.inquiry-reference')).toContainText('INQ-')
    await expect(page.locator('.inquiry-timestamp')).toContainText('WIB')
  })

  test('inquiry form shows validation messages', async ({ page }) => {
    await page.getByRole('button', { name: /Minta Konsultasi/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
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

  test('should not overflow horizontally at 360px and 414px', async ({ page }) => {
    for (const width of [360, 414]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    }
  })

  test('mobile homepage keeps the first product card within a short scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const firstCardTop = await page
      .locator('.product-card')
      .first()
      .evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    expect(firstCardTop).toBeLessThan(1300)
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

test.describe('Admin inquiry workflow (demo)', () => {
  async function loginAndOpenInquiries(page: Page) {
    await page.goto('/admin/login')
    await page.waitForLoadState('networkidle')
    await page.evaluate(async () => {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ])
    })
    await page.getByRole('button', { name: 'Isi Kredensial Demo' }).click()
    await page.getByRole('button', { name: 'Masuk Admin' }).click()
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({
      timeout: 20000,
    })
    await page.getByRole('link', { name: 'Orderan', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/orderan$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Orderan', exact: true }),
    ).toBeVisible()
    await expect(
      page.locator('.admin-recent-link', { hasText: 'INQ-' }).first(),
    ).toBeVisible({ timeout: 15000 })
  }

  test('lists seeded inquiries and filters by pipeline status', async ({ page }) => {
    await loginAndOpenInquiries(page)

    await expect(page.locator('.admin-recent-link', { hasText: 'INQ-' })).toHaveCount(5)
    await page.locator('.admin-filters').getByRole('button', { name: /^Menang/ }).click()
    await expect(page.locator('.admin-recent-link', { hasText: 'INQ-' })).toHaveCount(1)
    await expect(page.locator('.admin-recent-link', { hasText: 'Andi Pratama' })).toBeVisible()
  })

  test('updates status, adds a note, and records history', async ({ page }) => {
    await loginAndOpenInquiries(page)

    const inquiryRow = page.locator('.admin-recent-link', { hasText: 'INQ-' }).first()
    await inquiryRow.click()
    const detail = page.locator('.admin-inquiry-detail')
    await expect(detail).toBeVisible()

    await detail.getByLabel('Status').selectOption('contacted')
    await detail.getByLabel('Catatan internal').fill('Sudah dihubungi melalui telepon.')
    await detail.getByRole('button', { name: 'Simpan perubahan' }).click()

    await expect(detail.locator('.admin-success')).toContainText('Perubahan tersimpan')
    await expect(detail.locator('.admin-inquiry-detail-head .admin-status')).toHaveText(
      'Dihubungi',
    )
    await expect(detail.locator('.admin-timeline')).toContainText(
      'Sudah dihubungi melalui telepon.',
    )
    await expect(inquiryRow).toContainText('Pipeline: Dihubungi')
  })

  test('assigns an inquiry to the signed-in admin', async ({ page }) => {
    await loginAndOpenInquiries(page)

    await page.locator('.admin-recent-link', { hasText: 'INQ-' }).first().click()
    const detail = page.locator('.admin-inquiry-detail')
    await expect(detail.locator('.admin-inquiry-contact')).toContainText('Belum ditugaskan')

    await detail.getByRole('button', { name: 'Tugaskan ke saya' }).click()

    await expect(detail.locator('.admin-inquiry-contact')).toContainText('Anda')
    await expect(detail.getByRole('button', { name: 'Lepas penugasan' })).toBeVisible()
  })

  test('opens an inquiry from the dashboard deep link', async ({ page }) => {
    await page.goto('/admin/login')
    await page.waitForLoadState('networkidle')
    await page.evaluate(async () => {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ])
    })
    await page.getByRole('button', { name: 'Isi Kredensial Demo' }).click()
    await page.getByRole('button', { name: 'Masuk Admin' }).click()
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({
      timeout: 20000,
    })

    const recentInquiries = page.locator(
      'section[aria-labelledby="admin-recent-inquiry-title"] .admin-recent-link',
    )
    await expect(recentInquiries.first()).toBeVisible({ timeout: 15000 })
    await recentInquiries.first().click()

    await expect(page).toHaveURL(/\/admin\/orderan\?inquiry=/)
    await expect(page.locator('.admin-inquiry-detail')).toBeVisible({ timeout: 15000 })
    await expect(page.locator('.admin-inquiry-detail-title')).toContainText('INQ-')
  })

  test('exports filtered orderan (including inquiries) as CSV', async ({ page }) => {
    await loginAndOpenInquiries(page)

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Unduh CSV (sesuai filter)' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^orderan-\d{4}-\d{2}-\d{2}\.csv$/)

    const exportPath = await download.path()
    const { readFileSync } = await import('node:fs')
    const csv = readFileSync(exportPath, 'utf8')
    expect(csv).toContain('Kode Order/Referensi')
    expect(csv).toContain('INQ-')
  })
})

test.describe('Admin product & category CRUD (demo)', () => {
  async function loginAdmin(page: Page) {
    await page.goto('/admin/login')
    await page.waitForLoadState('networkidle')
    await page.evaluate(async () => {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 10000)),
      ])
    })
    await page.getByRole('button', { name: 'Isi Kredensial Demo' }).click()
    await page.getByRole('button', { name: 'Masuk Admin' }).click()
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({
      timeout: 20000,
    })
  }

  test('creates a product with a plan from the dialog form', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Produk', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Produk', exact: true })).toBeVisible()

    await page.getByRole('button', { name: '+ Tambah Produk' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByLabel(/Nama produk/).fill('Produk Uji E2E')
    await expect(page.getByLabel(/Slug \(URL\)/)).toHaveValue('produk-uji-e2e')
    await page.getByLabel(/^Kategori/).selectOption({ label: 'Ebook' })
    await page.getByLabel(/Format file/).fill('PDF')
    await page
      .getByLabel(/Cara akses/)
      .selectOption({ label: 'Tautan Google Drive privat setelah pembayaran terverifikasi' })
    await page.getByLabel(/Jenis produk/).selectOption({ label: 'Produk digital' })
    await page.getByLabel(/Deskripsi singkat/).fill('Produk uji untuk verifikasi CRUD admin.')
    await page.getByLabel(/Deskripsi lengkap/).fill('Deskripsi lengkap produk uji untuk verifikasi CRUD admin.')
    await page.getByLabel(/^Status/).selectOption({ value: 'published' })
    await page.getByLabel(/Nama paket/).fill('Standalone')
    await page.getByLabel(/Harga \(Rp\)/).fill('99000')
    await page.getByLabel(/Fitur paket/).fill('Fitur uji satu')
    await page.getByRole('button', { name: 'Buat Produk' }).click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(
      page.locator('.admin-product-row', { hasText: 'Produk Uji E2E' }),
    ).toBeVisible({ timeout: 15000 })

    // Detail ebook tersimpan dan termuat kembali saat produk diedit.
    await page
      .locator('.admin-product-row', { hasText: 'Produk Uji E2E' })
      .getByRole('button', { name: /^Ubah / })
      .click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByLabel(/Format file/)).toHaveValue('PDF')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('edits an existing product name', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Produk', exact: true }).click()
    await expect(page.locator('.admin-product-row').first()).toBeVisible({ timeout: 15000 })

    await page.locator('.admin-product-row').first().getByRole('button', { name: /^Ubah / }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByLabel(/Nama produk/).fill('Produk Diedit E2E')
    const ebookFormat = page.getByLabel(/Format file/)
    if (await ebookFormat.isVisible()) {
      await ebookFormat.fill('EPUB')
      await page
        .getByLabel(/Cara akses/)
        .selectOption({ label: 'Lampiran email setelah pembayaran terverifikasi' })
    }
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(
      page.locator('.admin-product-row', { hasText: 'Produk Diedit E2E' }),
    ).toBeVisible({ timeout: 15000 })
  })

  test('admin undangan details load and persist on edit (demo)', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Produk', exact: true }).click()
    await expect(page.locator('.admin-product-row').first()).toBeVisible({ timeout: 15000 })

    const undanganRow = page.locator('.admin-product-row', {
      hasText: 'Desain Kartu Undangan Cetak Premium',
    })
    await undanganRow.scrollIntoViewIfNeeded()
    await undanganRow.getByRole('button', { name: /^Ubah / }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    const eventTypesValue = await page.getByLabel(/Jenis acara\/desain/).inputValue()
    expect(eventTypesValue).toContain('Pernikahan')
    // Produk seed lama tidak memiliki slug: form menyediakan slug valid
    // turunan nama produk tanpa admin mengetiknya manual.
    await expect(page.getByLabel(/Slug \(URL\)/)).toHaveValue('desain-kartu-undangan-cetak-premium')
    // Mengedit nama tidak boleh diam-diam mengganti slug yang sudah ada.
    await page.getByLabel(/Nama produk/).fill('Desain Kartu Undangan Cetak Premium Revisi')
    await expect(page.getByLabel(/Slug \(URL\)/)).toHaveValue('desain-kartu-undangan-cetak-premium')
    await page.getByLabel(/Estimasi pengerjaan/).fill('5 hari kerja')
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    const renamedRow = page.locator('.admin-product-row', {
      hasText: 'Desain Kartu Undangan Cetak Premium Revisi',
    })
    await renamedRow.scrollIntoViewIfNeeded()
    await renamedRow.getByRole('button', { name: /^Ubah / }).click()
    await expect(page.getByLabel(/Estimasi pengerjaan/)).toHaveValue('5 hari kerja')
    await expect(page.getByLabel(/Slug \(URL\)/)).toHaveValue('desain-kartu-undangan-cetak-premium')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('admin website details load and persist on edit (demo)', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Produk', exact: true }).click()
    await expect(page.locator('.admin-product-row').first()).toBeVisible({ timeout: 15000 })

    const websiteRow = page.locator('.admin-product-row', {
      hasText: 'Landing Page UMKM Responsif',
    })
    await websiteRow.scrollIntoViewIfNeeded()
    await websiteRow.getByRole('button', { name: /^Ubah / }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByLabel(/Jenis website/)).toHaveValue('one-page')
    await page.getByLabel(/Estimasi pengerjaan/).fill('8 hari kerja')
    await page.getByRole('button', { name: 'Simpan Perubahan' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await websiteRow.scrollIntoViewIfNeeded()
    await websiteRow.getByRole('button', { name: /^Ubah / }).click()
    await expect(page.getByLabel(/Jenis website/)).toHaveValue('one-page')
    await expect(page.getByLabel(/Estimasi pengerjaan/)).toHaveValue('8 hari kerja')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('category with products cannot be deactivated; empty category can', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Kategori', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Kategori', exact: true })).toBeVisible()
    await expect(page.locator('.admin-product-row').first()).toBeVisible({ timeout: 15000 })

    await page.getByLabel(/Nama kategori/).fill('Kategori Uji E2E')
    await page.getByRole('button', { name: 'Buat Kategori' }).click()
    const newRow = page.locator('.admin-product-row', { hasText: 'Kategori Uji E2E' })
    await expect(newRow).toBeVisible({ timeout: 15000 })

    const ebookRow = page.locator('.admin-product-row', { hasText: 'Ebook' }).first()
    await ebookRow.getByRole('button', { name: /Nonaktifkan kategori/ }).click()
    await expect(page.getByRole('alert')).toContainText('masih berisi')

    await newRow.getByRole('button', { name: /Nonaktifkan kategori/ }).click()
    await expect(newRow).toContainText('Nonaktif', { timeout: 15000 })
  })
})
