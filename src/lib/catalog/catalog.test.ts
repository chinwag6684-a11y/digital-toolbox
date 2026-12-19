import { describe, it, expect } from 'vitest'
import {
  PRODUCTS,
  getProductBySlug,
  getProductPriceLabel,
  getProductSlug,
  isConsultationProduct,
} from '../../data/products'
import {
  filterDemoProducts,
  normalizeEbookDetails,
  normalizeUndanganDesainDetails,
  normalizeWebsiteDetails,
} from './catalog'

describe('Catalog slug helpers', () => {
  it('creates a unique, URL-safe slug for every demo product', () => {
    const slugs = PRODUCTS.map(getProductSlug)
    expect(new Set(slugs).size).toBe(PRODUCTS.length)
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })

  it('resolves a demo product by slug and rejects unknown slugs', () => {
    expect(getProductBySlug('panduan-digital-marketing-umkm')?.id).toBe('ebook-1')
    expect(getProductBySlug('tidak-ada')).toBeUndefined()
  })

  it('uses the explicit price label when present (custom quote is not Rp0)', () => {
    expect(
      getProductPriceLabel({
        ...PRODUCTS[0],
        price: 0,
        priceLabel: 'Konsultasi harga',
      }),
    ).toBe('Konsultasi harga')
  })

  it('marks only analysis/consultation products as needing consultation', () => {
    const audit = PRODUCTS.find((product) => product.id === 'analisis-1')
    const ebook = PRODUCTS.find((product) => product.id === 'ebook-1')
    const website = PRODUCTS.find((product) => product.id === 'website-1')

    expect(audit && isConsultationProduct(audit)).toBe(true)
    expect(ebook && isConsultationProduct(ebook)).toBe(false)
    expect(website && isConsultationProduct(website)).toBe(false)
  })
})

describe('Demo catalog filtering', () => {
  it('filters by category and search text', () => {
    const ebooks = filterDemoProducts({ category: 'ebook' })
    expect(ebooks.length).toBeGreaterThan(0)
    expect(ebooks.every((product) => product.category === 'ebook')).toBe(true)

    const search = filterDemoProducts({ search: 'panduan digital' })
    expect(search.some((product) => product.id === 'ebook-1')).toBe(true)
  })
})

describe('Ebook details normalization', () => {
  const validDetails = {
    fileFormat: 'PDF',
    packageContents: '1 ebook + workbook',
    fileCount: 2,
    language: 'Bahasa Indonesia',
    version: 'Edisi 2026',
    accessMethod: 'tautan-google-drive',
    maxDownloads: 5,
    downloadExpiryDays: 30,
  }

  it('normalizes a valid ebook_details object', () => {
    expect(normalizeEbookDetails(validDetails)).toEqual(validDetails)
  })

  it('rejects missing format/access method and non-object values', () => {
    expect(normalizeEbookDetails(null)).toBeNull()
    expect(normalizeEbookDetails('PDF')).toBeNull()
    expect(normalizeEbookDetails({ ...validDetails, fileFormat: ' ' })).toBeNull()
    expect(normalizeEbookDetails({ ...validDetails, accessMethod: 'kurir' })).toBeNull()
  })

  it('drops out-of-range numbers to null instead of forcing them', () => {
    const normalized = normalizeEbookDetails({
      ...validDetails,
      fileCount: 0,
      maxDownloads: -1,
      downloadExpiryDays: 1.5,
    })
    expect(normalized?.fileCount).toBeNull()
    expect(normalized?.maxDownloads).toBeNull()
    expect(normalized?.downloadExpiryDays).toBeNull()
  })

})

describe('Undangan & Desain details normalization', () => {
  const validDetails = {
    eventTypes: 'Pernikahan, khitanan',
    resultFormat: 'Gambar JPG/PNG + halaman web',
    fulfillmentType: 'digital-dan-cetak',
    designVariants: 'Elegan, rustic',
    printSpecs: 'Art carton 260gsm A5',
    revisionLimit: '2 kali revisi',
    requiresPreview: true,
    estimatedDuration: '3–5 hari kerja',
  }

  it('normalizes a valid undangan_desain_details object', () => {
    expect(normalizeUndanganDesainDetails(validDetails)).toEqual(validDetails)
  })

  it('rejects missing event types / invalid fulfillment and non-objects', () => {
    expect(normalizeUndanganDesainDetails(null)).toBeNull()
    expect(normalizeUndanganDesainDetails({ ...validDetails, eventTypes: ' ' })).toBeNull()
    expect(normalizeUndanganDesainDetails({ ...validDetails, fulfillmentType: 'kurir' })).toBeNull()
  })

  it('coerces requiresPreview strictly to boolean true', () => {
    expect(
      normalizeUndanganDesainDetails({ ...validDetails, requiresPreview: 'yes' })?.requiresPreview,
    ).toBe(false)
  })

})

describe('Website details normalization', () => {
  const validDetails = {
    websiteType: 'profil-usaha',
    pageCount: 8,
    packageScope: 'Beranda, Tentang, Layanan, Kontak',
    customerMaterials: 'Teks profil, foto, logo',
    domainHostingStatus: 'opsional',
    estimatedDuration: '14 hari kerja',
    revisionLimit: '2x revisi per tahap',
  }

  it('normalizes a valid website_details object', () => {
    expect(normalizeWebsiteDetails(validDetails)).toEqual(validDetails)
  })

  it('rejects invalid website type / domain-hosting status and non-objects', () => {
    expect(normalizeWebsiteDetails(null)).toBeNull()
    expect(normalizeWebsiteDetails({ ...validDetails, websiteType: 'toko-online' })).toBeNull()
    expect(normalizeWebsiteDetails({ ...validDetails, domainHostingStatus: 'gratis' })).toBeNull()
  })

  it('drops out-of-range pageCount to null instead of forcing it', () => {
    expect(normalizeWebsiteDetails({ ...validDetails, pageCount: 0 })?.pageCount).toBeNull()
    expect(normalizeWebsiteDetails({ ...validDetails, pageCount: null })?.pageCount).toBeNull()
  })
})
