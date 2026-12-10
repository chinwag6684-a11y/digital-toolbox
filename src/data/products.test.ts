import { describe, it, expect } from 'vitest'
import { formatRupiah, getProductsByCategory, getProductById, getActiveCategories, getOrderFlowLabel, getOrderFlowDescription, getOrderFlowSteps } from '../data/products'

describe('Product Data Utilities', () => {
  describe('formatRupiah', () => {
    it('formats number to IDR currency', () => {
      expect(formatRupiah(79000)).toContain('79.000')
      expect(formatRupiah(1500000)).toContain('1.500.000')
      expect(formatRupiah(0)).toContain('0')
    })
  })

  describe('getProductsByCategory', () => {
    it('returns all active products for "all" category', () => {
      const products = getProductsByCategory('all')
      expect(products.length).toBeGreaterThan(0)
      expect(products.every(p => p.isActive)).toBe(true)
    })

    it('returns filtered products for specific category', () => {
      const ebooks = getProductsByCategory('ebook')
      expect(ebooks.length).toBeGreaterThan(0)
      expect(ebooks.every(p => p.category === 'ebook')).toBe(true)
    })

    it('returns products for ai-automation category', () => {
      const products = getProductsByCategory('ai-automation')
      expect(products.length).toBeGreaterThan(0)
      expect(products.every(p => p.category === 'ai-automation')).toBe(true)
    })
  })

  describe('getProductById', () => {
    it('returns product for valid id', () => {
      const product = getProductById('ebook-1')
      expect(product).toBeDefined()
      expect(product?.id).toBe('ebook-1')
      expect(product?.name).toBe('Panduan Digital Marketing UMKM')
    })

    it('returns undefined for invalid id', () => {
      const product = getProductById('non-existent')
      expect(product).toBeUndefined()
    })
  })

  describe('getActiveCategories', () => {
    it('returns only categories with active products', () => {
      const categories = getActiveCategories()
      expect(categories.length).toBeGreaterThan(0)
      expect(categories.every(c => c.count > 0)).toBe(true)
      expect(categories.find(c => c.id === 'all')).toBeUndefined()
    })
  })

  describe('Order Flow Helpers', () => {
    it('getOrderFlowLabel returns correct labels', () => {
      expect(getOrderFlowLabel('instant-download')).toBe('Unduh Instan')
      expect(getOrderFlowLabel('custom-design')).toBe('Desain Kustom')
      expect(getOrderFlowLabel('website-app-automation')).toBe('Implementasi Digital')
      expect(getOrderFlowLabel('analysis-consultation')).toBe('Konsultasi & Analisis')
    })

    it('getOrderFlowDescription returns descriptions', () => {
      expect(getOrderFlowDescription('instant-download')).toContain('siap unduh')
      expect(getOrderFlowDescription('custom-design')).toContain('Brief → Pratinjau')
      expect(getOrderFlowDescription('website-app-automation')).toContain('Kebutuhan Awal')
      expect(getOrderFlowDescription('analysis-consultation')).toContain('Data Awal')
    })

    it('getOrderFlowSteps returns correct step count', () => {
      expect(getOrderFlowSteps('instant-download')).toHaveLength(3)
      expect(getOrderFlowSteps('custom-design')).toHaveLength(4)
      expect(getOrderFlowSteps('website-app-automation')).toHaveLength(4)
      expect(getOrderFlowSteps('analysis-consultation')).toHaveLength(3)
    })
  })
})