import { useEffect, useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  createGenericOrder,
  fetchPaymentInstructions,
  OrderApiError,
  type CreatedGenericOrderResult,
} from '../lib/orders/api'
import type { PaymentInstruction } from '../lib/orders/generic'
import { formatRupiah, isConsultationProduct, type Product } from '../data/products'
import { saveOrderAccessToken } from '../lib/orders/accessTokenStorage'
import {
  type OrderKind,
  ORDER_KIND_LABELS,
  ORDER_KIND_HAS_PREVIEW,
  ORDER_KIND_HAS_REVISIONS,
  type PaymentMethod,
  PAYMENT_METHODS,
} from '../lib/orders/generic'
import './UnifiedCheckout.css'

interface UnifiedCheckoutProps {
  product: Product
  onSuccess?: (result: CreatedGenericOrderResult) => void
}

type CheckoutStep = 'data' | 'detail' | 'ringkasan'

type FieldValue = string | number | boolean | string[] | null
type FieldValues = Record<string, FieldValue>

const UNDANGAN_EVENT_TYPES = [
  'Pernikahan',
  'Khitanan',
  'Aqiqah',
  'Ulang Tahun',
  'Syukuran',
  'Peresmian',
  'Wisuda',
  'Lainnya',
]

/** Pemetaan kategori produk ke `orderKind` yang dipakai backend order generik. */
function resolveOrderKind(category: string, fulfillmentType?: string): OrderKind {
  switch (category) {
    case 'undangan-desain':
      return fulfillmentType === 'cetak' || fulfillmentType === 'digital-dan-cetak'
        ? 'invitation_print'
        : 'invitation_digital'
    case 'website':
      return 'website'
    case 'aplikasi':
      return 'aplikasi'
    case 'ai-tools-automation':
      return 'ai_automation'
    case 'dokumen-legalitas':
      return 'dokumen_legalitas'
    case 'identitas-mockup':
      return 'identitas_mockup'
    case 'konten-medsos':
      return 'konten_medsos'
    case 'presentasi-slide':
      return 'presentasi_slide'
    case 'analisis-strategi':
      return 'analisis_strategi'
    case 'kebutuhan-usaha':
      return 'umkm_support'
    default:
      return 'ebook'
  }
}

interface FormField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'select' | 'radio' | 'checkbox' | 'date' | 'url' | 'file_upload'
  placeholder?: string
  helpText?: string
  required: boolean
  options?: string[]
  fullWidth?: boolean
  section?: string
}

const FIELD_LABELS: Record<string, string> = {
  business_name: 'Nama Bisnis / Usaha',
  contact_person: 'Nama Kontak Person',
  contact_phone: 'Nomor HP Kontak',
  contact_email: 'Email Kontak',

  website_type: 'Jenis Website',
  page_count: 'Jumlah Halaman',
  domain_status: 'Status Domain & Hosting',
  customer_materials: 'Materi yang Disediakan',
  features_needed: 'Fitur yang Dibutuhkan',
  reference_urls: 'Referensi Website',

  app_category: 'Kategori Aplikasi',
  app_platform: 'Platform Target',
  integration_needs: 'Kebutuhan Integrasi',
  user_roles: 'Peran Pengguna',
  data_migration: 'Migrasi Data',

  ai_app_category: 'Kategori AI App',
  subscription_plan: 'Paket Berlangganan',
  team_size: 'Ukuran Tim',
  api_usage: 'Estimasi Penggunaan API',

  prompt_category: 'Kategori Prompt',
  prompt_format: 'Format Output',
  use_case: 'Kasus Penggunaan',

  content_type: 'Jenis Konten',
  platforms: 'Platform Media Sosial',
  posting_frequency: 'Frekuensi Posting',
  brand_voice: 'Tone of Voice',
  content_pillars: 'Pilar Konten',

  presentation_type: 'Jenis Presentasi',
  slide_count: 'Jumlah Slide',
  audience: 'Audiens',
  branding_assets: 'Aset Branding Tersedia',

  document_type: 'Jenis Dokumen',
  legal_category: 'Kategori Legal',
  jurisdiction: 'Yurisdiksi',
  parties_involved: 'Pihak Terkait',

  design_type: 'Jenis Desain',
  mockup_type: 'Jenis Mockup',
  brand_guidelines: 'Pedoman Brand',
  color_preferences: 'Preferensi Warna',
  style_preferences: 'Preferensi Gaya',

  automation_type: 'Jenis Otomasi',
  trigger_type: 'Tipe Trigger',
  integration_apps: 'Aplikasi Terintegrasi',
  workflow_steps: 'Langkah Workflow',

  analysis_type: 'Jenis Analisis',
  business_stage: 'Tahap Bisnis',
  focus_areas: 'Area Fokus',
  deliverable_format: 'Format Deliverable',

  business_name_gbp: 'Nama Bisnis di Google',
  business_address: 'Alamat Bisnis',
  business_category_gbp: 'Kategori Bisnis',
  photos_provided: 'Foto Disediakan',

  support_category: 'Kategori Dukungan',
  business_license_status: 'Status Izin Usaha',
  employee_count: 'Jumlah Karyawan',
  monthly_revenue: 'Omset Bulanan',
}

function getFieldsForCategory(category: string, product: Product): FormField[] {
  const baseFields: FormField[] = [
    { key: 'business_name', label: FIELD_LABELS.business_name, type: 'text', placeholder: 'Nama bisnis/usaha Anda', required: false },
    { key: 'contact_person', label: FIELD_LABELS.contact_person, type: 'text', placeholder: 'Nama kontak person', required: false },
    { key: 'contact_phone', label: FIELD_LABELS.contact_phone, type: 'phone', placeholder: '+62 8xx xxxx xxxx', required: false },
    { key: 'contact_email', label: FIELD_LABELS.contact_email, type: 'email', placeholder: 'email@bisnis.id', required: false },
  ]

  switch (category) {
    case 'website':
      return [
        { key: 'website_type', label: FIELD_LABELS.website_type, type: 'select', options: ['Landing Page', 'Profil Perusahaan', 'E-commerce', 'Booking/Reservasi', 'Blog/Portal', 'Lainnya'], required: true },
        { key: 'page_count', label: FIELD_LABELS.page_count, type: 'number', placeholder: 'Contoh: 5', required: true },
        { key: 'domain_status', label: FIELD_LABELS.domain_status, type: 'select', options: ['Belum punya domain/hosting', 'Punya domain, butuh hosting', 'Punya domain & hosting sendiri', 'Gunakan subdomain DigitalBox'], required: true },
        { key: 'customer_materials', label: FIELD_LABELS.customer_materials, type: 'textarea', placeholder: 'Logo, foto, teks, warna brand, dll.', required: false, fullWidth: true },
        { key: 'features_needed', label: FIELD_LABELS.features_needed, type: 'textarea', placeholder: 'Form kontak, blog, galeri, chat, dll.', required: false, fullWidth: true },
        { key: 'reference_urls', label: FIELD_LABELS.reference_urls, type: 'textarea', placeholder: 'Satu URL per baris', required: false, fullWidth: true },
      ]
    case 'aplikasi':
      return [
        { key: 'app_category', label: FIELD_LABELS.app_category, type: 'select', options: ['Retail/POS', 'Kuliner/Cafe', 'Layanan/Booking', 'Kantor/HR', 'Pendidikan', 'Lainnya'], required: true },
        { key: 'app_platform', label: FIELD_LABELS.app_platform, type: 'select', options: ['Web App', 'Mobile App (Android/iOS)', 'Desktop', 'Semua platform'], required: true },
        { key: 'integration_needs', label: FIELD_LABELS.integration_needs, type: 'textarea', placeholder: 'Payment gateway, accounting, CRM, dll.', required: false, fullWidth: true },
        { key: 'user_roles', label: FIELD_LABELS.user_roles, type: 'textarea', placeholder: 'Admin, kasir, manajer, staff, dll.', required: false, fullWidth: true },
        { key: 'data_migration', label: FIELD_LABELS.data_migration, type: 'radio', options: ['Tidak ada', 'Dari Excel/CSV', 'Dari sistem lama', 'Butuh bantuan migrasi'], required: true },
      ]
    case 'ai-tools-automation':
      return [
        { key: 'proses_berulang', label: 'Proses berulang yang ingin diotomatiskan', type: 'textarea', placeholder: 'Contoh: kirim invoice dan pengingat pembayaran ke pelanggan setiap bulan', required: true, fullWidth: true },
        { key: 'alat_digunakan', label: 'Aplikasi / alat yang dipakai saat ini', type: 'text', placeholder: 'Contoh: Google Sheets, WhatsApp, Gmail, Tokopedia', required: true },
        { key: 'pemicu', label: 'Pemicu yang diinginkan', type: 'text', placeholder: 'Contoh: setiap ada pesanan baru masuk, atau setiap tanggal 1', required: true },
        { key: 'hasil_diharapkan', label: 'Hasil yang diharapkan', type: 'textarea', placeholder: 'Contoh: laporan rekap otomatis dan pesan pengingat terkirim tanpa manual', required: true, fullWidth: true },
        { key: 'batasan_keamanan', label: 'Catatan keamanan', type: 'textarea', placeholder: 'Jangan menulis kata sandi, API key, atau token di sini. Akses pihak ketiga akan diatur aman setelah kontak.', required: false, fullWidth: true },
      ]
    case 'konten-medsos':
      return [
        { key: 'content_type', label: FIELD_LABELS.content_type, type: 'select', options: ['Content Calendar', 'Social Media Posts', 'Video/Reels Script', 'Copywriting', 'Campaign Strategy', 'Design Assets'], required: true },
        { key: 'platforms', label: FIELD_LABELS.platforms, type: 'select', options: ['Instagram', 'TikTok', 'LinkedIn', 'Facebook', 'Twitter/X', 'YouTube Shorts', 'Semua platform'], required: true },
        { key: 'posting_frequency', label: FIELD_LABELS.posting_frequency, type: 'select', options: ['Harian', '3x seminggu', 'Seminggu', 'Bulanan', 'Custom'], required: true },
        { key: 'brand_voice', label: FIELD_LABELS.brand_voice, type: 'select', options: ['Profesional', 'Friendly/Casual', 'Inspiratif', 'Edukatif', 'Promosif', 'Custom'], required: true },
        { key: 'content_pillars', label: FIELD_LABELS.content_pillars, type: 'textarea', placeholder: 'Contoh: Edukasi produk, Testimoni, Tips, Promo', required: false, fullWidth: true },
      ]
    case 'presentasi-slide':
      return [
        { key: 'presentation_type', label: FIELD_LABELS.presentation_type, type: 'select', options: ['Pitch Deck Investor', 'Company Profile', 'Proposal Bisnis', 'Laporan Bulanan/Tahunan', 'Materi Training', 'Infografis', 'Lainnya'], required: true },
        { key: 'slide_count', label: FIELD_LABELS.slide_count, type: 'number', placeholder: 'Jumlah slide', required: true },
        { key: 'audience', label: FIELD_LABELS.audience, type: 'select', options: ['Investor', 'Klien/Calon Klien', 'Internal Team', 'Publik Umum', 'Pemerintah/Regulator'], required: true },
        { key: 'branding_assets', label: FIELD_LABELS.branding_assets, type: 'radio', options: ['Sudah punya brand guideline', 'Punya logo saja', 'Belum punya aset branding', 'Butuh buat branding dulu'], required: true },
      ]
    case 'dokumen-legalitas':
      return [
        { key: 'document_type', label: FIELD_LABELS.document_type, type: 'select', options: ['Proposal', 'Laporan', 'Surat Resmi', 'SOP', 'Perjanjian/Kontrak', 'Company Profile', 'Job Description', 'SWOT Analysis', 'Business Plan', 'Lainnya'], required: true },
        { key: 'legal_category', label: FIELD_LABELS.legal_category, type: 'select', options: ['Umum', 'Ketenagakerjaan', 'Perdata', 'Pajak', 'Perizinan', 'Korporasi', 'Kekayaan Intelektual'], required: false },
        { key: 'jurisdiction', label: FIELD_LABELS.jurisdiction, type: 'select', options: ['Indonesia (UU/Lokal)', 'Internasional', 'Khusus Daerah'], required: false },
        { key: 'parties_involved', label: FIELD_LABELS.parties_involved, type: 'textarea', placeholder: 'Pihak-pihak yang terlibat', required: false, fullWidth: true },
      ]
    case 'identitas-mockup':
      return [
        { key: 'design_type', label: FIELD_LABELS.design_type, type: 'select', options: ['Logo & Brand', 'Brand Identity Kit', 'Kemasan & Label', 'Merchandise', 'Branding Toko', 'Corporate Identity', 'Pendidikan/Organisasi', 'Mockup Produk'], required: true },
        { key: 'mockup_type', label: FIELD_LABELS.mockup_type, type: 'select', options: ['Kemasan', 'Baju/Mug/Tas', 'Stiker/Label', 'Billboard/Spanduk', 'Digital Device', 'Lainnya'], required: false },
        { key: 'brand_guidelines', label: FIELD_LABELS.brand_guidelines, type: 'radio', options: ['Sudah punya brand guideline', 'Punya logo & warna', 'Hanya punya nama', 'Butuh buat dari nol'], required: true },
        { key: 'color_preferences', label: FIELD_LABELS.color_preferences, type: 'textarea', placeholder: 'Kode warna / moodboard / referensi', required: false, fullWidth: true },
        { key: 'style_preferences', label: FIELD_LABELS.style_preferences, type: 'select', options: ['Minimalis', 'Modern', 'Klasik/Elegan', 'Playful/Colorful', 'Professional/Corporate', 'Custom'], required: false },
      ]
    case 'analisis-strategi':
      return [
        { key: 'analysis_type', label: FIELD_LABELS.analysis_type, type: 'select', options: ['SWOT Analysis', 'Market Research', 'Competitor Analysis', 'Business Model Canvas', 'Financial Projection', 'Growth Strategy', 'Digital Transformation'], required: true },
        { key: 'business_stage', label: FIELD_LABELS.business_stage, type: 'select', options: ['Ide/Pre-seed', 'Startup/Early', 'Growth/Scaling', 'Mature/Optimization', 'Turnaround'], required: true },
        { key: 'focus_areas', label: FIELD_LABELS.focus_areas, type: 'textarea', placeholder: 'Area yang ingin dianalisis', required: true, fullWidth: true },
        { key: 'deliverable_format', label: FIELD_LABELS.deliverable_format, type: 'select', options: ['PDF Report', 'PowerPoint', 'Excel Dashboard', 'Notion/Document', 'Video Presentasi'], required: true },
      ]
    case 'kebutuhan-usaha': {
      if (product.id === 'kuliner-brand-1') {
        return [
          // Section A: Informasi Usaha
          { key: 'kategori_usaha', label: 'Pilih kategori usaha', type: 'select', options: ['Toko kue / Bakery', 'Catering / Nasi kotak', 'Sambal / Bumbu kemasan', 'Keripik / Snack / Makanan ringan', 'Frozen food', 'Kedai kopi / Coffee shop', 'Cafe', 'Restoran / Rumah makan', 'Minuman / Juice / Beverage', 'Oleh-oleh khas daerah', 'Makanan rumahan', 'Lainnya'], required: true, section: 'A. Informasi Usaha', helpText: 'Pilih satu kategori usaha kuliner yang paling mendekati bisnis Anda' },
          { key: 'nama_usaha_brand', label: 'Nama usaha / brand', type: 'text', placeholder: 'Contoh: Roti Bakar Senja', required: true, section: 'A. Informasi Usaha', helpText: 'Nama brand usaha kuliner Anda' },
          { key: 'status_usaha', label: 'Status usaha', type: 'select', options: ['Baru akan dibuka', 'Sudah berjalan', 'Sedang melakukan rebranding'], required: true, section: 'A. Informasi Usaha', helpText: 'Pilih status usaha saat ini' },

          // Section B: Identitas Standar Usaha
          { key: 'identitas_logo', label: 'Pembuatan logo usaha', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Desain logo usaha kuliner Anda' },
          { key: 'identitas_wa_business', label: 'Setup WhatsApp Business', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Setup akun WhatsApp Business untuk usaha' },
          { key: 'identitas_wa_foto', label: 'Foto profil dan cover WhatsApp', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Desain foto profil dan cover WhatsApp Business' },
          { key: 'identitas_katalog_wa', label: 'Katalog produk WhatsApp', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Setup katalog produk di WhatsApp Business' },
          { key: 'identitas_gbp', label: 'Google Business Profile', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Buat atau klaim profil usaha di Google (termasuk pengaturan lokasi Google Maps)' },
          { key: 'identitas_qr_wa', label: 'QR Code WhatsApp', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'QR Code untuk kontak WhatsApp usaha' },
          { key: 'identitas_qr_maps', label: 'QR Code Google Maps', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'QR Code untuk arah lokasi di Google Maps' },
          { key: 'identitas_foto_sosmed', label: 'Foto profil Instagram / Facebook', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Desain foto profil untuk Instagram dan Facebook' },
          { key: 'identitas_kartu_digital', label: 'Kartu nama digital', type: 'checkbox', required: false, section: 'B. Identitas Standar Usaha', helpText: 'Kartu nama digital untuk usaha kuliner' },

          // Section C1: Kemasan Makanan dan Minuman
          { key: 'kemasan_food_box', label: 'Kotak makanan / Food Box', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Kotak kemasan untuk makanan' },
          { key: 'kemasan_lunch_box', label: 'Lunch Box / Nasi Kotak', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Lunch box atau nasi kotak' },
          { key: 'kemasan_paper_bowl', label: 'Paper Bowl', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Mangkak kertas untuk makanan' },
          { key: 'kemasan_paper_bag', label: 'Paper Bag makanan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Tas kertas untuk kemasan makanan' },
          { key: 'kemasan_plastik', label: 'Plastik kemasan makanan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Plastik kemasan makanan' },
          { key: 'kemasan_standing_pouch', label: 'Standing Pouch / Zipper Pouch', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Pouch berdiri dengan zipper' },
          { key: 'kemasan_botol', label: 'Botol minuman / Botol saus', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Botol untuk minuman atau saus' },
          { key: 'kemasan_cup', label: 'Cup minuman / Gelas kopi', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Cup atau gelas untuk minuman/kopi' },
          { key: 'kemasan_kotak_kue', label: 'Kotak kue / Cake Box', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Kotak untuk kue atau cake' },
          { key: 'kemasan_kotak_roti', label: 'Kotak roti / Pastry Box', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Kotak untuk roti atau pastry' },
          { key: 'kemasan_toples', label: 'Toples / Jar makanan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Toples atau jar untuk makanan' },
          { key: 'kemasan_foil', label: 'Aluminium Foil / Food Tray', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Foil aluminium atau food tray' },
          { key: 'kemasan_tas', label: 'Tas belanja / Shopping Bag', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Tas belanja atau shopping bag' },
          { key: 'kemasan_stiker', label: 'Stiker logo / Label produk', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Stiker logo atau label produk' },
          { key: 'kemasan_segel', label: 'Segel kemasan / Tamper Seal', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Segel kemasan untuk keamanan produk' },
          { key: 'kemasan_kartu_ucapan', label: 'Kartu ucapan / Thank You Card', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Kartu ucapan atau thank you card' },
          { key: 'kemasan_lainnya', label: 'Lainnya', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Kemasan Makanan & Minuman', helpText: 'Perlengkapan kemasan lainnya' },

          // Section C2: Desain promosi dan identitas visual
          { key: 'promo_banner', label: 'Banner / Spanduk usaha', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain banner atau spanduk usaha' },
          { key: 'promo_neon_box', label: 'Neon Box / Papan nama', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain neon box atau papan nama' },
          { key: 'promo_standing_banner', label: 'Standing Banner / X-Banner', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain standing banner atau X-banner' },
          { key: 'promo_menu', label: 'Desain menu makanan dan minuman', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain menu makanan dan minuman' },
          { key: 'promo_daftar_harga', label: 'Desain daftar harga', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain daftar harga produk' },
          { key: 'promo_paket_catering', label: 'Desain paket catering / Paket menu', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain paket catering atau paket menu' },
          { key: 'promo_katalog', label: 'Desain katalog produk', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain katalog produk kuliner' },
          { key: 'promo_brosur', label: 'Brosur / Flyer promosi', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain brosur atau flyer promosi' },
          { key: 'promo_voucher', label: 'Voucher / Kupon pelanggan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain voucher atau kupon pelanggan' },
          { key: 'promo_konten', label: 'Desain konten promosi', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain konten untuk promosi media sosial' },
          { key: 'promo_stiker_promo', label: 'Desain stiker promo', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain stiker promosi' },
          { key: 'promo_lainnya', label: 'Lainnya', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Desain Promosi & Identitas Visual', helpText: 'Desain promosi lainnya' },

          // Section C3: Perlengkapan operasional
          { key: 'operasi_seragam', label: 'Seragam karyawan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain seragam karyawan' },
          { key: 'operasi_apron', label: 'Apron / Celemek', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain apron atau celemek' },
          { key: 'operasi_topi', label: 'Topi / Hairnet karyawan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain topi atau hairnet karyawan' },
          { key: 'operasi_nota', label: 'Nota pesanan', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain nota pesanan' },
          { key: 'operasi_label_tanggal', label: 'Label tanggal produksi dan kedaluwarsa', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain label tanggal produksi dan kedaluwarsa' },
          { key: 'operasi_label_komposisi', label: 'Label komposisi dan informasi produk', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain label komposisi dan informasi produk' },
          { key: 'operasi_kartu_member', label: 'Kartu member / Loyalty Card', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain kartu member atau loyalty card' },
          { key: 'operasi_stempel', label: 'Stempel usaha', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain stempel usaha' },
          { key: 'operasi_lakban', label: 'Lakban custom', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Desain lakban custom' },
          { key: 'operasi_lainnya', label: 'Lainnya', type: 'checkbox', required: false, section: 'C. Perlengkapan Khusus - Perlengkapan Operasional', helpText: 'Perlengkapan operasional lainnya' },

          // Section D1: Media sosial dan pemasaran
          { key: 'digital_ig', label: 'Pembuatan akun Instagram bisnis', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Pembuatan akun Instagram bisnis' },
          { key: 'digital_fb', label: 'Setup Facebook Page', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Setup halaman Facebook bisnis' },
          { key: 'digital_tiktok', label: 'Setup TikTok bisnis', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Setup akun TikTok bisnis' },
          { key: 'digital_feed_ig', label: 'Desain feed Instagram', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Desain feed Instagram' },
          { key: 'digital_template_konten', label: 'Template konten promosi', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Template konten promosi' },
          { key: 'digital_jasa_konten', label: 'Jasa pembuatan konten', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Jasa pembuatan konten media sosial' },
          { key: 'digital_editing_video', label: 'Editing video promosi', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Editing video promosi' },
          { key: 'digital_pengelolaan_sosmed', label: 'Pengelolaan media sosial', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Pengelolaan akun media sosial' },
          { key: 'digital_iklan', label: 'Iklan digital / Ads', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Media Sosial & Pemasaran', helpText: 'Iklan digital atau ads' },

          // Section D2: Website dan penjualan online
          { key: 'digital_web_profil', label: 'Website profil usaha', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Website profil usaha kuliner' },
          { key: 'digital_web_katalog', label: 'Website katalog makanan', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Website katalog makanan' },
          { key: 'digital_web_pesanan', label: 'Website pemesanan makanan', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Website pemesanan makanan' },
          { key: 'digital_menu_qr', label: 'Menu digital QR Code', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Menu digital dengan QR Code' },
          { key: 'digital_web_catering', label: 'Website catering / Pemesanan paket', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Website catering atau pemesanan paket' },
          { key: 'digital_order_wa', label: 'Sistem order melalui WhatsApp', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Sistem pemesanan melalui WhatsApp' },
          { key: 'digital_web_toko', label: 'Website toko online', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Website & Penjualan Online', helpText: 'Website toko online' },

          // Section D3: Aplikasi dan operasional
          { key: 'digital_pos', label: 'Aplikasi Kasir / POS', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Aplikasi kasir atau POS' },
          { key: 'digital_stok', label: 'Aplikasi manajemen stok bahan baku', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Aplikasi manajemen stok bahan baku' },
          { key: 'digital_pesanan_catering', label: 'Sistem pesanan catering', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Sistem pesanan catering' },
          { key: 'digital_pencatatan', label: 'Sistem pencatatan pembelian', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Sistem pencatatan pembelian' },
          { key: 'digital_resep', label: 'Sistem manajemen resep / Food Cost', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Sistem manajemen resep atau food cost' },
          { key: 'digital_laporan', label: 'Sistem laporan penjualan', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Sistem laporan penjualan' },
          { key: 'digital_dashboard', label: 'Dashboard analisis bisnis', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Dashboard analisis bisnis' },
          { key: 'digital_pelanggan', label: 'Sistem manajemen pelanggan', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Sistem manajemen pelanggan' },
          { key: 'digital_multi_outlet', label: 'Sistem multi-outlet / Cabang', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Sistem multi-outlet atau cabang' },
          { key: 'digital_otomatisasi_wa', label: 'Otomatisasi WhatsApp', type: 'checkbox', required: false, section: 'D. Aplikasi dan Sistem Digital - Aplikasi & Operasional', helpText: 'Otomatisasi WhatsApp' },

          // Section E: Kebutuhan lainnya
          { key: 'kebutuhan_lainnya', label: 'Kebutuhan lainnya', type: 'textarea', placeholder: 'Tuliskan kebutuhan lain yang belum tercantum di atas...', required: false, fullWidth: true, section: 'E. Kebutuhan Lainnya', helpText: 'Tuliskan kebutuhan lain yang belum tercantum' },
          { key: 'pengadaan_pilihan', label: 'Apakah ingin dibantu pengadaan barang sekaligus desain?', type: 'select', options: ['Ya, desain dan pengadaan barang', 'Hanya desain', 'Hanya pengadaan barang', 'Belum tahu, ingin konsultasi dahulu'], required: true, section: 'E. Kebutuhan Lainnya', helpText: 'Pilih opsi pengadaan barang dan desain' },

          // Section F: Standar informasi penawaran
          { key: 'info_produk_utama', label: 'Produk utama', type: 'text', placeholder: 'Makanan / minuman yang dijual', required: true, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Produk utama makanan/minuman yang dijual' },
          { key: 'info_jumlah', label: 'Jumlah kebutuhan', type: 'text', placeholder: 'Contoh: 500 kotak', required: true, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Jumlah kebutuhan contoh 500 kotak' },
          { key: 'info_ukuran', label: 'Ukuran', type: 'text', placeholder: 'Jika sudah diketahui', required: false, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Ukuran jika sudah diketahui' },
          { key: 'info_bahan', label: 'Bahan', type: 'text', placeholder: 'Jika sudah memiliki preferensi', required: false, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Bahan jika sudah memiliki preferensi' },
          { key: 'info_lokasi_pengiriman', label: 'Lokasi pengiriman', type: 'text', placeholder: 'Kota dan alamat', required: true, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Kota dan alamat lokasi pengiriman' },
          { key: 'info_referensi_desain', label: 'Referensi desain', type: 'text', placeholder: 'Jika ada', required: false, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Referensi desain jika ada' },
          { key: 'info_target_selesai', label: 'Target selesai', type: 'text', placeholder: 'Tanggal kebutuhan', required: true, section: 'F. Standar Informasi Penawaran Harga', helpText: 'Tanggal target selesai/kebutuhan' },

          { key: 'setuju_data', label: 'Saya menyatakan bahwa seluruh informasi yang diberikan benar dan dapat dipertanggungjawabkan.', type: 'checkbox', required: true, section: 'Persetujuan', fullWidth: true },
          { key: 'setuju_privasi', label: 'Saya menyetujui penggunaan data pribadi untuk keperluan pengurusan legalitas usaha oleh DigitalBox.', type: 'checkbox', required: true, section: 'Persetujuan', fullWidth: true },
        ]
      }
      if (product.id === 'umkm-2') {
        return [
          { key: 'jenis_layanan', label: 'Jenis Layanan Legalitas', type: 'select', options: ['Pendaftaran Baru (Akta + NIB + NPWP + AHU)', 'Perubahan Data Legalitas', 'Pembaruan Data Legalitas'], required: true, section: 'Layanan', helpText: 'Pilih jenis layanan yang dibutuhkan untuk PT Anda. "Pendaftaran Baru" = full service akta hingga terbit semua dokumen' },
          { key: 'nama_pt', label: 'Nama PT (minimal 3 alternatif)', type: 'textarea', placeholder: 'Contoh:\n1. PT DigitalBox Indonesia\n2. PT DigitalBox Teknologi\n3. PT Box Digital Nusantara', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Masukkan minimal 3 alternatif nama PT, pisahkan dengan baris baru' },
          { key: 'alamat_kantor', label: 'Alamat lengkap kantor PT', type: 'textarea', placeholder: 'Alamat lengkap dengan RT/RW, kelurahan, kecamatan, kota, provinsi, kode pos', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Alamat lengkap kantor untuk keperluan akta & NIB/OSS' },
          { key: 'bukti_alamat', label: 'Upload bukti kepemilikan/sewa kantor', type: 'file_upload', placeholder: 'Akte tanah / PBB / Kontrak sewa / Surat izin lokasi (maksimal 2)', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Bukti hak atas tanah/bangunan atau kontrak sewa, maksimal 2 file, format JPG/PNG/PDF max 5MB' },
          { key: 'kbli', label: 'Bidang usaha & KBLI yang diinginkan', type: 'textarea', placeholder: 'Contoh: 62015 - Jasa pemrograman komputer; 46411 - Perdagangan besar eceran komputer', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Masukkan kode & nama KBLI (bisa multiple, pisahkan dengan titik koma)' },
          { key: 'modal_disetor', label: 'Modal disetor (Rp)', type: 'text', placeholder: 'Contoh: 50.000.000 (minimal 25% dari modal dasar)', required: true, section: 'Identitas Perusahaan', helpText: 'Jumlah modal disetor minimal 25% dari modal dasar PT' },
          { key: 'bukti_setoran', label: 'Upload bukti setoran modal', type: 'file_upload', placeholder: 'Bukti transfer / deposito / giro (maksimal 1)', required: false, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Bukti setoran modal ke rekening notaris/perusahaan, opsional tapi disarankan' },
          { key: 'struktur_saham', label: 'Struktur kepemilikan saham', type: 'textarea', placeholder: 'Contoh:\nBudi Santoso - 60% (Direktur Utama)\nAni Wijaya - 40% (Komisaris)', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Daftar nama pemegang saham & persentase kepemilikan' },
          { key: 'direksi_komisaris', label: 'Data Direksi & Komisaris (KTP + NPWP masing-masing)', type: 'textarea', placeholder: 'Format per baris:\nNama Lengkap | NIK KTP | NPWP | Jabatan (Direktur/Komisaris)\n\nContoh:\nBudi Santoso | 3171234567890001 | 12.345.678.9-012.000 | Direktur Utama\nAni Wijaya | 3171234567890002 | 12.345.678.9-013.000 | Komisaris', required: true, fullWidth: true, section: 'Data Direksi & Komisaris', helpText: 'Masukkan data lengkap semua Direksi & Komisaris: Nama, NIK KTP, NPWP, Jabatan' },
          { key: 'ktp_direktur', label: 'Upload KTP semua Direksi & Komisaris', type: 'file_upload', placeholder: 'File PDF/ZIP gabungan KTP semua Direksi & Komisaris (maksimal 1)', required: true, fullWidth: true, section: 'Data Direksi & Komisaris', helpText: 'Gabungkan semua KTP dalam 1 file PDF atau ZIP, maksimal 5MB' },
          { key: 'npwp_direktur', label: 'Upload NPWP semua Direksi & Komisaris', type: 'file_upload', placeholder: 'File PDF/ZIP gabungan NPWP semua Direksi & Komisaris (maksimal 1)', required: true, fullWidth: true, section: 'Data Direksi & Komisaris', helpText: 'Gabungkan semua NPWP dalam 1 file PDF atau ZIP, maksimal 5MB' },
          { key: 'whatsapp_aktif', label: 'Nomor WhatsApp aktif (kontak utama)', type: 'phone', placeholder: '+62 8xx xxxx xxxx', required: true, section: 'Kontak', helpText: 'Nomor WhatsApp untuk proses dan konfirmasi' },
          { key: 'email_aktif', label: 'Email aktif perusahaan', type: 'email', placeholder: 'contoh@perusahaan.com', required: true, section: 'Kontak', helpText: 'Email untuk menerima dokumen dan notifikasi status pengurusan' },
          { key: 'akta_pendirian', label: 'Upload Akta Pendirian lama (jika sudah ada/perubahan)', type: 'file_upload', placeholder: 'File PDF Akta Pendirian lama (opsional, maksimal 1)', required: false, fullWidth: true, section: 'Dokumen Existing (Opsional)', helpText: 'Hanya untuk perubahan data: upload akta lama, format PDF max 5MB' },
          { key: 'sk_pengesahan', label: 'Upload SK Pengesahan AHU lama (jika sudah ada)', type: 'file_upload', placeholder: 'File PDF SK Pengesahan AHU lama (opsional, maksimal 1)', required: false, fullWidth: true, section: 'Dokumen Existing (Opsional)', helpText: 'Hanya untuk perubahan data: upload SK AHU lama, format PDF max 5MB' },
          { key: 'npwp_perusahaan', label: 'Upload NPWP Perusahaan lama (jika sudah ada)', type: 'file_upload', placeholder: 'File PDF NPWP Perusahaan lama (opsional, maksimal 1)', required: false, fullWidth: true, section: 'Dokumen Existing (Opsional)', helpText: 'Hanya untuk perubahan data: upload NPWP lama, format PDF max 5MB' },
          { key: 'nib_lama', label: 'Nomor NIB lama (jika sudah ada)', type: 'text', placeholder: 'Opsional - hanya untuk perubahan data', required: false, section: 'Dokumen Existing (Opsional)', helpText: 'Nomor NIB yang sudah terdaftar sebelumnya' },
          { key: 'setuju_data', label: 'Saya menyatakan bahwa informasi dan dokumen perusahaan yang diberikan benar dan sah.', type: 'checkbox', required: true, section: 'Persetujuan', fullWidth: true },
          { key: 'setuju_privasi', label: 'Saya menyetujui penggunaan data dan dokumen perusahaan untuk keperluan pengurusan legalitas oleh DigitalBox.', type: 'checkbox', required: true, section: 'Persetujuan', fullWidth: true },
        ]
      }
      if (product.id === 'umkm-3') {
        return [
          { key: 'jenis_layanan', label: 'Jenis Layanan Legalitas', type: 'select', options: ['Pendaftaran Baru (Akta + NIB + NPWP + AHU)', 'Perubahan Data Legalitas', 'Pembaruan Data Legalitas', 'Aktivasi NPWP'], required: true, section: 'Layanan', helpText: 'Pilih jenis layanan legalitas CV. "Pendaftaran Baru" = full service akta hingga terbit semua dokumen' },
          { key: 'nama_cv', label: 'Nama CV (minimal 3 alternatif)', type: 'textarea', placeholder: 'Contoh:\n1. CV DigitalBox Indonesia\n2. CV DigitalBox Teknologi\n3. CV Box Digital Nusantara', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Masukkan minimal 3 alternatif nama CV, pisahkan dengan baris baru' },
          { key: 'alamat_kantor', label: 'Alamat lengkap kantor CV', type: 'textarea', placeholder: 'Alamat lengkap dengan RT/RW, kelurahan, kecamatan, kota, provinsi, kode pos', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Alamat lengkap kantor untuk keperluan akta & NIB/OSS' },
          { key: 'bukti_alamat', label: 'Upload bukti kepemilikan/sewa kantor', type: 'file_upload', placeholder: 'Akte tanah / PBB / Kontrak sewa / Surat izin lokasi (maksimal 2)', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Bukti hak atas tanah/bangunan atau kontrak sewa, maksimal 2 file, format JPG/PNG/PDF max 5MB' },
          { key: 'kbli', label: 'Bidang usaha & KBLI yang diinginkan', type: 'textarea', placeholder: 'Contoh: 86201 - Praktik dokter umum; 69101 - Jasa konstruksi bangunan', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Masukkan kode & nama KBLI (bisa multiple, pisahkan dengan titik koma)' },
          { key: 'modal_cv', label: 'Modal CV & Pembagian Keuntungan/Rugi', type: 'textarea', placeholder: 'Contoh:\nModal: Rp 100.000.000\nBudi Santoso (Sekutu Aktif) - 60% keuntungan/rugi\nAni Wijaya (Sekutu Pasif) - 40% keuntungan/rugi', required: true, fullWidth: true, section: 'Identitas Perusahaan', helpText: 'Masukkan total modal & persentase bagi hasil per sekutu' },
          { key: 'sekutu_pengurus', label: 'Data Sekutu Aktif & Pengurus (KTP + NPWP masing-masing)', type: 'textarea', placeholder: 'Format per baris:\nNama Lengkap | NIK KTP | NPWP | Peran (Sekutu Aktif/Pengurus)\n\nContoh:\nBudi Santoso | 3171234567890001 | 12.345.678.9-012.000 | Sekutu Aktif\nAni Wijaya | 3171234567890002 | 12.345.678.9-013.000 | Pengurus', required: true, fullWidth: true, section: 'Data Sekutu & Pengurus', helpText: 'Masukkan data lengkap semua Sekutu Aktif & Pengurus: Nama, NIK KTP, NPWP, Peran' },
          { key: 'ktp_sekutu', label: 'Upload KTP semua Sekutu & Pengurus', type: 'file_upload', placeholder: 'File PDF/ZIP gabungan KTP semua Sekutu & Pengurus (maksimal 1)', required: true, fullWidth: true, section: 'Data Sekutu & Pengurus', helpText: 'Gabungkan semua KTP dalam 1 file PDF atau ZIP, maksimal 5MB' },
          { key: 'npwp_sekutu', label: 'Upload NPWP semua Sekutu & Pengurus', type: 'file_upload', placeholder: 'File PDF/ZIP gabungan NPWP semua Sekutu & Pengurus (maksimal 1)', required: true, fullWidth: true, section: 'Data Sekutu & Pengurus', helpText: 'Gabungkan semua NPWP dalam 1 file PDF atau ZIP, maksimal 5MB' },
          { key: 'whatsapp_aktif', label: 'Nomor WhatsApp aktif (kontak utama)', type: 'phone', placeholder: '+62 8xx xxxx xxxx', required: true, section: 'Kontak', helpText: 'Nomor WhatsApp untuk proses dan konfirmasi' },
          { key: 'email_aktif', label: 'Email aktif CV', type: 'email', placeholder: 'contoh@cv.com', required: true, section: 'Kontak', helpText: 'Email untuk menerima dokumen dan notifikasi status pengurusan' },
          { key: 'akta_pendirian', label: 'Upload Akta Pendirian CV lama (jika sudah ada/perubahan)', type: 'file_upload', placeholder: 'File PDF Akta Pendirian CV lama (opsional, maksimal 1)', required: false, fullWidth: true, section: 'Dokumen Existing (Opsional)', helpText: 'Hanya untuk perubahan data: upload akta CV lama, format PDF max 5MB' },
          { key: 'bukti_pendaftaran_ahu', label: 'Upload Bukti Pencatatan AHU lama (jika sudah ada)', type: 'file_upload', placeholder: 'File PDF Bukti Pencatatan AHU lama (opsional, maksimal 1)', required: false, fullWidth: true, section: 'Dokumen Existing (Opsional)', helpText: 'Hanya untuk perubahan data: upload bukti AHU lama, format PDF max 5MB' },
          { key: 'npwp_cv', label: 'Upload NPWP CV lama (jika sudah ada)', type: 'file_upload', placeholder: 'File PDF NPWP CV lama (opsional, maksimal 1)', required: false, fullWidth: true, section: 'Dokumen Existing (Opsional)', helpText: 'Hanya untuk perubahan data: upload NPWP CV lama, format PDF max 5MB' },
          { key: 'nib_lama', label: 'Nomor NIB lama (jika sudah ada)', type: 'text', placeholder: 'Opsional - hanya untuk perubahan data', required: false, section: 'Dokumen Existing (Opsional)', helpText: 'Nomor NIB yang sudah terdaftar sebelumnya' },
          { key: 'setuju_data', label: 'Saya menyatakan bahwa informasi dan dokumen perusahaan yang diberikan benar dan sah.', type: 'checkbox', required: true, section: 'Persetujuan', fullWidth: true },
          { key: 'setuju_privasi', label: 'Saya menyetujui penggunaan data dan dokumen perusahaan untuk keperluan pengurusan legalitas oleh DigitalBox.', type: 'checkbox', required: true, section: 'Persetujuan', fullWidth: true },
        ]
      }
      return baseFields
    }
    case 'ebook':
      return []
    case 'undangan-desain': {
      return [
        { key: 'event_type', label: 'Jenis Acara', type: 'select', options: UNDANGAN_EVENT_TYPES, required: true },
        { key: 'event_name', label: 'Nama Acara', type: 'text', placeholder: 'Contoh: Pernikahan Andi & Rina', required: true },
        { key: 'event_date', label: 'Tanggal Acara', type: 'date', placeholder: '', required: true },
        { key: 'event_time', label: 'Waktu Acara', type: 'text', placeholder: 'Contoh: 09.00 WIB', required: true },
        { key: 'event_location', label: 'Lokasi / Alamat Lengkap Acara', type: 'text', placeholder: 'Contoh: Gedung Serba Guna, Jakarta', required: true },
        { key: 'file_format', label: 'Format File yang Dibutuhkan', type: 'select', options: ['JPG/PNG', 'HTML single page', 'PDF siap cetak', 'Semua format di atas'], required: true },
        { key: 'request_notes', label: 'Data acara / teks undangan / referensi desain', type: 'textarea', placeholder: 'Nama mempelai, susunan acara, atau tautan referensi desain bila ada', required: false, fullWidth: true },
      ]
    }
    default:
      return baseFields
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const WHATSAPP_RE = /^[+0-9][0-9\s\-()]{7,29}$/

export function UnifiedCheckout({ product, onSuccess }: UnifiedCheckoutProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const navigate = useNavigate()

  const [step, setStep] = useState<CheckoutStep>('data')
  const [contactName, setContactName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [answers, setAnswers] = useState<FieldValues>({})
  const [consent, setConsent] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris')
  const [note, setNote] = useState('')
  const [uploadedPhotos, setUploadedPhotos] = useState<File[]>([])
  const [umkmUploads, setUmkmUploads] = useState<Record<string, File[]>>({})
  const [shippingAddress, setShippingAddress] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [instructions, setInstructions] = useState<Partial<Record<PaymentMethod, PaymentInstruction>>>({})

  const category = product.category
  const fulfillmentType = product.undanganDesainDetails?.fulfillmentType
  const orderKind = resolveOrderKind(category, fulfillmentType)
  const categoryLabel = ORDER_KIND_LABELS[orderKind] || category
  const hasPreview = ORDER_KIND_HAS_PREVIEW[orderKind]
  const hasRevisions = ORDER_KIND_HAS_REVISIONS[orderKind]
  const isUndangan = category === 'undangan-desain'
  const isCetakUndangan = isUndangan && (fulfillmentType === 'cetak' || fulfillmentType === 'digital-dan-cetak')
  const isConsultation = isConsultationProduct(product)

  useEffect(() => {
    let cancelled = false
    fetchPaymentInstructions()
      .then((list) => {
        if (cancelled) return
        const next: Partial<Record<PaymentMethod, PaymentInstruction>> = {}
        for (const item of list) next[item.method] = item
        setInstructions(next)
      })
      .catch(() => {
        // Instruksi tetap tersedia di halaman konfirmasi setelah order dibuat.
      })
    return () => { cancelled = true }
  }, [])

  const activeInstruction = instructions[paymentMethod]

  const categoryFields = getFieldsForCategory(category, product)
  const plans = product.plans ?? []
  const pricedPlans = plans.filter(p => p.billingType !== 'custom_quote' && p.priceAmount !== null)
  const [selectedPlanId, setSelectedPlanId] = useState(pricedPlans[0]?.id ?? '')
  const selectedPlan = pricedPlans.find(p => p.id === selectedPlanId) ?? pricedPlans[0]

  const selectedPrice = selectedPlan?.priceAmount ?? product.price

  // Langkah 1: validasi data pelanggan
  function validateStep1(): Record<string, string> {
    const next: Record<string, string> = {}
    if (!contactName.trim()) next.contact_name = 'Nama lengkap wajib diisi.'
    if (!email.trim()) next.email = 'Alamat email wajib diisi.'
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Format email belum benar.'
    if (!phone.trim()) next.phone = 'Nomor HP/WhatsApp wajib diisi.'
    else if (!WHATSAPP_RE.test(phone.trim())) next.phone = 'Nomor HP/WhatsApp belum benar.'
    if (isCetakUndangan && !shippingAddress.trim()) next.shipping_address = 'Alamat lengkap pengiriman wajib diisi.'
    return next
  }

  // Langkah 2: validasi detail kategori + pembayaran
  function validateStep2(): Record<string, string> {
    const next: Record<string, string> = {}
    const isUndangan = category === 'undangan-desain'

    if (isUndangan) {
      if (!answers.event_type) next.event_type = 'Jenis undangan wajib dipilih.'
      if (!String(answers.event_name ?? '').trim()) next.event_name = 'Nama acara wajib diisi.'
      if (!answers.event_date) next.event_date = 'Tanggal acara wajib diisi.'
      if (!String(answers.event_time ?? '').trim()) next.event_time = 'Waktu acara wajib diisi.'
      if (!String(answers.event_location ?? '').trim()) next.event_location = 'Lokasi acara wajib diisi.'
      if (!answers.file_format) next.file_format = 'Format file wajib dipilih.'
      if (!paymentMethod) next.payment_method = 'Metode pembayaran wajib dipilih.'
      if (!consent) next.consent = 'Persetujuan kontak wajib dicentang.'
    } else if (category === 'kebutuhan-usaha') {
      for (const field of categoryFields) {
        const value = answers[field.key]
        if (field.required && (!value || (typeof value === 'string' && !value.trim()))) {
          next[field.key] = `${field.label.replace(/\s*\*$/, '')} wajib diisi.`
        }
        if (field.type === 'file_upload' && field.required) {
          const files = umkmUploads[field.key] ?? []
          if (files.length === 0) {
            next[field.key] = `${field.label.replace(/\s*\*$/, '')} wajib diisi.`
          }
        }
        if (field.type === 'checkbox' && field.required && answers[field.key] !== true) {
          next[field.key] = `${field.label.replace(/\s*\*$/, '')} wajib dicentang.`
        }
      }
      if (pricedPlans.length > 0 && !selectedPlanId) {
        next.plan = 'Paket wajib dipilih.'
      }
      if (!isConsultation && !paymentMethod) {
        next.payment_method = 'Metode pembayaran wajib dipilih.'
      }
      if (!consent) {
        next.consent = 'Centang persetujuan kontak terlebih dahulu.'
      }
    } else {
      for (const field of categoryFields) {
        const value = answers[field.key]
        if (field.required && (!value || (typeof value === 'string' && !value.trim()))) {
          next[field.key] = `${field.label.replace(/\s*\*$/, '')} wajib diisi.`
        }
      }
      if (pricedPlans.length > 0 && !selectedPlanId) {
        next.plan = 'Paket wajib dipilih.'
      }
      if (!isConsultation && !paymentMethod) {
        next.payment_method = 'Metode pembayaran wajib dipilih.'
      }
      if (!consent) {
        next.consent = 'Centang persetujuan kontak terlebih dahulu.'
      }
    }
    return next
  }

  function buildIntakeData(): Record<string, unknown> {
    const intake: Record<string, unknown> = {
      contactName: contactName.trim(),
      businessName: businessName.trim() || null,
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      paymentMethod,
      consent,
      category,
      note: note.trim() || null,
    }
    const isUndangan = category === 'undangan-desain'
    if (isUndangan) {
      intake.event_type = answers.event_type
      intake.event_name = String(answers.event_name ?? '').trim() || null
      intake.event_date = answers.event_date
      intake.event_time = String(answers.event_time ?? '').trim() || null
      intake.event_location = String(answers.event_location ?? '').trim() || null
      intake.file_format = answers.file_format
      intake.photos = uploadedPhotos.map(f => f.name)
      intake.note = note.trim() || null
      if (isCetakUndangan) {
        intake.shipping_address = shippingAddress.trim() || null
      }
    }
    if (category === 'kebutuhan-usaha') {
      for (const [key, files] of Object.entries(umkmUploads)) {
        if (files.length > 0) {
          intake[key] = files.map(f => f.name)
        }
      }
    }
    for (const field of categoryFields) {
      if (answers[field.key] !== undefined && answers[field.key] !== null && answers[field.key] !== '') {
        intake[field.key] = answers[field.key]
      }
    }
    return intake
  }

  function goNext() {
    if (step === 'data') {
      const e = validateStep1()
      setErrors(e)
      if (Object.keys(e).length > 0) return
      setStep('detail')
    } else if (step === 'detail') {
      const e = validateStep2()
      setErrors(e)
      if (Object.keys(e).length > 0) return
      setStep('ringkasan')
    }
  }

  function goPrev() {
    if (step === 'detail') setStep('data')
    else if (step === 'ringkasan') setStep('detail')
    setErrors({})
    setGeneralError(null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    setGeneralError(null)

    setSubmitting(true)
    try {
      const intakeData = buildIntakeData()
      const result = await createGenericOrder({
        productId: product.id,
        planId: selectedPlanId || '',
        orderKind,
        paymentMethod,
        customerName: contactName.trim(),
        customerEmail: email.trim().toLowerCase() || null,
        customerWhatsapp: phone.trim(),
        intakeData,
        estimate: null,
      })
      saveOrderAccessToken(result.order.orderCode, result.accessToken)
      if (onSuccess) {
        onSuccess(result)
      } else {
        navigate(`/order/confirmation?code=${encodeURIComponent(result.order.orderCode)}`, {
          state: { accessToken: result.accessToken },
        })
      }
    } catch (error) {
      if (error instanceof OrderApiError) {
        if (error.fields) {
          const mapped: Record<string, string> = {}
          for (const [key, messages] of Object.entries(error.fields)) {
            if (key in mapped || messages.length === 0) continue
            mapped[key] = messages[0]
          }
          setErrors(mapped)
        }
        setGeneralError(error.message)
      } else {
        setGeneralError('Pesanan belum bisa dikirim. Periksa koneksi Anda lalu coba lagi.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const fieldId = (name: string) => `checkout-${uid}-${name}`
  const errorId = (name: string) => `checkout-${uid}-${name}-error`

  const stepLabels: Record<CheckoutStep, string> = {
    data: '1. Data Pelanggan',
    detail: '2. Detail & Pembayaran',
    ringkasan: '3. Ringkasan & Konfirmasi',
  }

  const stepTitles: Record<CheckoutStep, string> = {
    data: 'Data Pelanggan',
    detail: 'Detail Pesanan & Pembayaran',
    ringkasan: 'Ringkasan & Konfirmasi Pesanan',
  }

  return (
    <div className="unified-checkout" aria-label="Alur pemesanan progresif">
      <div className="checkout-header">
        <h2 className="checkout-title">{stepTitles[step]}</h2>
        <p className="checkout-desc">
          Pesan <strong>{product.name}</strong> tanpa keranjang — isi data, pilih paket,
          lalu konfirmasi pembayaran.
        </p>
      </div>

      <div className="checkout-progress" role="tablist" aria-label="Langkah pemesanan">
        {(['data', 'detail', 'ringkasan'] as CheckoutStep[]).map((s) => {
          const active = step === s
          const completed = (step === 'detail' && s === 'data') || (step === 'ringkasan' && s !== 'ringkasan')
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={active}
              className={`checkout-step${active ? ' active' : ''}${completed ? ' done' : ''}`}
              disabled={s === 'detail' && step === 'data' ? false : s === 'ringkasan' && step !== 'detail'}
              onClick={() => {
                if (s === 'data') setStep('data')
                else if (s === 'detail' && step === 'ringkasan') setStep('detail')
                else if (s === 'detail' && step === 'data') {
                  const e = validateStep1()
                  setErrors(e)
                  if (Object.keys(e).length === 0) setStep('detail')
                }
              }}
            >
              <span className="checkout-step-number">
                {s === 'data' ? '1' : s === 'detail' ? '2' : '3'}
              </span>
              <span className="checkout-step-label">{stepLabels[s]}</span>
            </button>
          )
        })}
      </div>

      {/* Langkah 1: Data Pelanggan */}
      {step === 'data' && (
        <form onSubmit={(e) => { e.preventDefault(); goNext() }} noValidate className="checkout-form">
          <div className="checkout-section">
            <div className="checkout-field">
              <label htmlFor={fieldId('contact_name')}>Nama Lengkap *</label>
              <input
                id={fieldId('contact_name')}
                type="text"
                autoComplete="name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                aria-invalid={Boolean(errors.contact_name)}
                aria-describedby={errors.contact_name ? errorId('contact_name') : undefined}
                required
              />
              {errors.contact_name && <p className="field-error" id={errorId('contact_name')} role="alert">{errors.contact_name}</p>}
            </div>
            {category !== 'ebook' && category !== 'undangan-desain' && (
              <div className="checkout-field">
                <label htmlFor={fieldId('business_name')}>Nama Bisnis / Usaha</label>
                <input
                  id={fieldId('business_name')}
                  type="text"
                  autoComplete="organization"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  aria-invalid={Boolean(errors.business_name)}
                  aria-describedby={errors.business_name ? errorId('business_name') : undefined}
                />
                {errors.business_name && <p className="field-error" id={errorId('business_name')} role="alert">{errors.business_name}</p>}
              </div>
            )}
            <div className="checkout-field">
              <label htmlFor={fieldId('email')}>Email *</label>
              <input
                id={fieldId('email')}
                type="email"
                autoComplete="email"
                placeholder="nama@bisnis.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? errorId('email') : undefined}
                required
              />
              <p className="field-help">Dipakai untuk bukti pesanan dan pengiriman hasil digital.</p>
              {errors.email && <p className="field-error" id={errorId('email')} role="alert">{errors.email}</p>}
            </div>
            <div className="checkout-field">
              <label htmlFor={fieldId('phone')}>Nomor HP / WhatsApp *</label>
              <input
                id={fieldId('phone')}
                type="tel"
                autoComplete="tel"
                placeholder="+62 812 3456 7890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? errorId('phone') : undefined}
                required
              />
              {errors.phone && <p className="field-error" id={errorId('phone')} role="alert">{errors.phone}</p>}
            </div>
            {isCetakUndangan && (
              <div className="checkout-field checkout-field-full">
                <label htmlFor={fieldId('shipping_address')}>Alamat Lengkap Pengiriman Undangan Fisik *</label>
                <textarea
                  id={fieldId('shipping_address')}
                  rows={3}
                  placeholder="Alamat lengkap dengan kode pos untuk pengiriman undangan cetak"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  aria-invalid={Boolean(errors.shipping_address)}
                  aria-describedby={errors.shipping_address ? errorId('shipping_address') : undefined}
                  required
                />
                {errors.shipping_address && <p className="field-error" id={errorId('shipping_address')} role="alert">{errors.shipping_address}</p>}
              </div>
            )}
          </div>
          <div className="checkout-actions">
            <button type="button" className="btn-outline" disabled tabIndex={-1}>
              Langkah 1
            </button>
            <button type="submit" className="btn-primary btn-lg" disabled={submitting}>
              {submitting ? 'Memeriksa data…' : 'Lanjut ke Detail'}
            </button>
          </div>
        </form>
      )}

      {/* Langkah 2: Detail & Pembayaran */}
      {step === 'detail' && (
        <form onSubmit={(e) => { e.preventDefault(); goNext() }} noValidate className="checkout-form">
          <div className="checkout-section">
            {categoryFields.length > 0 && (
              <>
                {(() => {
                  // Group fields by section
                  const sections: Record<string, FormField[]> = {}
                  categoryFields.forEach((field) => {
                    const sectionKey = field.section || 'Detail'
                    if (!sections[sectionKey]) sections[sectionKey] = []
                    sections[sectionKey].push(field)
                  })
                  return Object.entries(sections).map(([sectionName, fields]) => (
                    <div key={sectionName} className="checkout-section-group">
                      <h4 className="checkout-subsection-title">{sectionName}</h4>
                      <div className="checkout-grid">
                        {fields.map((field) => (
                          <div
                            key={field.key}
                            className={`checkout-field${field.fullWidth || field.type === 'textarea' ? ' checkout-field-full' : ''}`}
                          >
                            <label htmlFor={fieldId(field.key)}>
                              {field.label}
                              {field.required && <span className="required-mark">*</span>}
                            </label>
                            {field.helpText && <p className="field-help">{field.helpText}</p>}
                            {field.type === 'textarea' && (
                              <textarea
                                id={fieldId(field.key)}
                                rows={3}
                                placeholder={field.placeholder}
                                value={(answers[field.key] as string) ?? ''}
                                onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                                aria-invalid={Boolean(errors[field.key])}
                                aria-describedby={errors[field.key] ? errorId(field.key) : undefined}
                                required={field.required}
                              />
                            )}
                            {field.type === 'select' && (
                              <select
                                id={fieldId(field.key)}
                                value={(answers[field.key] as string) ?? ''}
                                onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                                aria-invalid={Boolean(errors[field.key])}
                                aria-describedby={errors[field.key] ? errorId(field.key) : undefined}
                                required={field.required}
                              >
                                <option value="">— Pilih —</option>
                                {(field.options ?? []).map((option) => (
                                  <option key={option} value={option}>{option}</option>
                                ))}
                              </select>
                            )}
                            {field.type === 'radio' && field.options && (
                              <div className="radio-group">
                                {field.options.map((option) => (
                                  <label key={option} className="radio-option">
                                    <input
                                      type="radio"
                                      name={fieldId(field.key)}
                                      value={option}
                                      checked={answers[field.key] === option}
                                      onChange={() => setAnswers((prev) => ({ ...prev, [field.key]: option }))}
                                      required={field.required}
                                    />
                                    <span>{option}</span>
                                  </label>
                                ))}
                              </div>
                            )}
                            {(field.type === 'text' || field.type === 'date' || field.type === 'number' || field.type === 'email' || field.type === 'phone' || field.type === 'url') && (
                              <input
                                id={fieldId(field.key)}
                                type={field.type}
                                placeholder={field.placeholder}
                                value={(answers[field.key] as string) ?? ''}
                                onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                                aria-invalid={Boolean(errors[field.key])}
                                aria-describedby={errors[field.key] ? errorId(field.key) : undefined}
                                required={field.required}
                              />
                            )}
                            {field.type === 'file_upload' && (
                              <div className="checkout-field-file">
                                <label className="file-upload-label">
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                    multiple={field.key === 'foto_tempat_usaha'}
                                    onChange={(e) => {
                                      const files = Array.from(e.target.files ?? [])
                                      const max = field.key === 'foto_tempat_usaha' ? 2 : 1
                                      const key = field.key
                                      const prev = umkmUploads[key] ?? []
                                      const next = [...prev, ...files].slice(0, max)
                                      setUmkmUploads((prev) => ({ ...prev, [key]: next }))
                                    }}
                                    disabled={(umkmUploads[field.key] ?? []).length >= (field.key === 'foto_tempat_usaha' ? 2 : 1)}
                                    aria-label={field.label}
                                  />
                                  {(umkmUploads[field.key] ?? []).length > 0
                                    ? `Pilih file (${(umkmUploads[field.key] ?? []).length}/${field.key === 'foto_tempat_usaha' ? 2 : 1})`
                                    : 'Pilih file'}
                                </label>
                                {(umkmUploads[field.key] ?? []).map((file, idx) => (
                                  <div key={idx} className="photo-upload-item">
                                    <span className="photo-name">📎 {file.name}</span>
                                    <button
                                      type="button"
                                      className="photo-remove"
                                      onClick={() => setUmkmUploads((prev) => { const arr = prev[field.key] ?? []; return { ...prev, [field.key]: arr.filter((_f, i: number) => i !== idx) } })}
                                      aria-label={`Hapus file ${file.name}`}
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                                {field.required && (umkmUploads[field.key] ?? []).length === 0 && (
                                  <p className="field-error" id={errorId(field.key)} role="alert">{field.label} wajib diisi.</p>
                                )}
                              </div>
                            )}
                            {field.type === 'checkbox' && (
                              <label className="checkbox-option">
                                <input
                                  type="checkbox"
                                  id={fieldId(field.key)}
                                  checked={answers[field.key] === true}
                                  onChange={() => setAnswers((prev) => ({ ...prev, [field.key]: !answers[field.key] }))}
                                  required={field.required}
                                />
                                <span>{field.label}</span>
                              </label>
                            )}
                            {errors[field.key] && <p className="field-error" id={errorId(field.key)} role="alert">{errors[field.key]}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                })()}
              </>
            )}

            {category === 'undangan-desain' && (
              <>
                <h3 className="checkout-section-title">Foto untuk Undangan</h3>
                <p className="checkout-help">Maksimal 2 foto. Format: JPG, PNG, WebP. Maksimal 5 MB per file.</p>
                <div className="photo-upload-grid">
                  {uploadedPhotos.map((file, idx) => (
                    <div key={idx} className="photo-upload-item">
                      <span className="photo-name">📷 {file.name}</span>
                      <button
                        type="button"
                        className="photo-remove"
                        onClick={() => setUploadedPhotos(prev => prev.filter((_, i) => i !== idx))}
                        aria-label={`Hapus foto ${file.name}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <label className="photo-upload-label">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? [])
                        const next = [...uploadedPhotos, ...files].slice(0, 2)
                        setUploadedPhotos(next)
                      }}
                      disabled={uploadedPhotos.length >= 2}
                      aria-label="Pilih foto undangan (maksimal 2)"
                    />
                    {uploadedPhotos.length >= 2
                      ? 'Maksimal 2 foto tercapai'
                      : `Pilih foto (${uploadedPhotos.length}/2)`}
                  </label>
                  {errors.photo_upload && <p className="field-error" role="alert">{errors.photo_upload}</p>}
                </div>
              </>
            )}

            {pricedPlans.length > 0 && (
              <>
                <h3 className="checkout-section-title">Pilih Paket</h3>
                <div className="checkout-plan-grid">
                  {pricedPlans.map((plan) => {
                    const active = plan.id === selectedPlanId
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        className={`checkout-plan-card${active ? ' active' : ''}`}
                        onClick={() => setSelectedPlanId(plan.id)}
                        aria-checked={active}
                      >
                        <span className="checkout-plan-name">{plan.name}</span>
                        <span className="checkout-plan-price">{formatRupiah(plan.priceAmount ?? 0)}</span>
                        {plan.billingType === 'monthly' && <span className="checkout-plan-cycle">/ bulan</span>}
                        {plan.billingType === 'yearly' && <span className="checkout-plan-cycle">/ tahun</span>}
                        {plan.billingType === 'custom_quote' && <span className="checkout-plan-cycle">Konsultasi harga</span>}
                      </button>
                    )
                  })}
                </div>
                {errors.plan && <p className="field-error" role="alert">{errors.plan}</p>}
              </>
            )}

            {!isConsultation && (
              <div className="checkout-field">
                <label>Metode Pembayaran *</label>
                <div className="payment-method-options">
                  {PAYMENT_METHODS.map((method) => (
                    <label key={method.value} className={`payment-method-option ${paymentMethod === method.value ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="payment_method"
                        value={method.value}
                        checked={paymentMethod === method.value}
                        onChange={() => setPaymentMethod(method.value)}
                      />
                      <span>{method.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="checkout-field">
              <label htmlFor={fieldId('note')}>Catatan untuk tim kami (opsional)</label>
              <textarea
                id={fieldId('note')}
                rows={2}
                placeholder="Catatan tambahan atau pertanyaan khusus…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="checkout-field checkout-consent">
              <label htmlFor={fieldId('consent')}>
                <input
                  id={fieldId('consent')}
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  required
                />
                <span>
                  Saya bersedia dihubungi via WhatsApp dan/atau email mengenai pesanan ini. *
                </span>
              </label>
              {errors.consent && <p className="field-error" role="alert">{errors.consent}</p>}
            </div>
          </div>
          <div className="checkout-actions">
            <button type="button" className="btn-outline" onClick={goPrev}>
              ← Kembali
            </button>
            <button type="submit" className="btn-primary btn-lg" disabled={submitting}>
              {submitting ? 'Memeriksa…' : 'Lanjut ke Ringkasan'}
            </button>
          </div>
        </form>
      )}

      {/* Langkah 3: Ringkasan & Konfirmasi */}
      {step === 'ringkasan' && (
        <div className="checkout-section checkout-summary">
          <h3 className="checkout-section-title">Ringkasan Pesanan</h3>

          <div className="checkout-summary-grid">
            {category === 'undangan-desain' ? (
              <>
                <div className="checkout-summary-item">
                  <label>Produk</label>
                  <span className="checkout-summary-value">{product.name}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Jenis Undangan</label>
                  <span className="checkout-summary-value">{answers.event_type}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Nama Acara</label>
                  <span className="checkout-summary-value">{answers.event_name}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Tanggal Acara</label>
                  <span className="checkout-summary-value">{answers.event_date}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Waktu Acara</label>
                  <span className="checkout-summary-value">{answers.event_time}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Lokasi Acara</label>
                  <span className="checkout-summary-value">{answers.event_location}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Format File</label>
                  <span className="checkout-summary-value">{answers.file_format}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Nama</label>
                  <span className="checkout-summary-value">{contactName.trim()}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Nomor HP</label>
                  <span className="checkout-summary-value">{phone.trim()}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Pembayaran</label>
                  <span className="checkout-summary-value">{PAYMENT_METHODS.find(m => m.value === paymentMethod)?.label ?? paymentMethod}</span>
                </div>
                {isCetakUndangan && (
                  <div className="checkout-summary-item checkout-summary-full">
                    <label>Alamat Pengiriman</label>
                    <span className="checkout-summary-value">{shippingAddress.trim()}</span>
                  </div>
                )}
                {uploadedPhotos.length > 0 && (
                  <div className="checkout-summary-item checkout-summary-full">
                    <label>Foto Undangan</label>
                    <span className="checkout-summary-value">{uploadedPhotos.map(f => f.name).join(', ')}</span>
                  </div>
                )}
              </>
              ) : category === 'kebutuhan-usaha' ? (
                <>
                  <div className="checkout-summary-item">
                    <label>Produk</label>
                    <span className="checkout-summary-value">{product.name}</span>
                  </div>
                  <div className="checkout-summary-item">
                    <label>Layanan</label>
                    <span className="checkout-summary-value">{answers.jenis_layanan}</span>
                  </div>
                  {product.id === 'kuliner-brand-1' && (
                    <>
                      <div className="checkout-summary-item">
                        <label>Kategori Usaha</label>
                        <span className="checkout-summary-value">{answers.kategori_usaha}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>Nama Usaha / Brand</label>
                        <span className="checkout-summary-value">{answers.nama_usaha_brand}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>Status Usaha</label>
                        <span className="checkout-summary-value">{answers.status_usaha}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Identitas Standar Usaha</label>
                        <span className="checkout-summary-value">
                          {answers.identitas_logo ? '✓ Pembuatan logo usaha<br/>' : ''}
                          {answers.identitas_wa_business ? '✓ Setup WhatsApp Business<br/>' : ''}
                          {answers.identitas_wa_foto ? '✓ Foto profil dan cover WhatsApp<br/>' : ''}
                          {answers.identitas_katalog_wa ? '✓ Katalog produk WhatsApp<br/>' : ''}
                          {answers.identitas_gbp ? '✓ Google Business Profile + Lokasi Google Maps<br/>' : ''}
                          {answers.identitas_qr_wa ? '✓ QR Code WhatsApp<br/>' : ''}
                          {answers.identitas_qr_maps ? '✓ QR Code Google Maps<br/>' : ''}
                          {answers.identitas_foto_sosmed ? '✓ Foto profil Instagram / Facebook<br/>' : ''}
                          {answers.identitas_kartu_digital ? '✓ Kartu nama digital' : ''}
                        </span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Kemasan Makanan & Minuman</label>
                        <span className="checkout-summary-value">
                          {answers.kemasan_food_box ? '✓ Kotak makanan / Food Box<br/>' : ''}
                          {answers.kemasan_lunch_box ? '✓ Lunch Box / Nasi Kotak<br/>' : ''}
                          {answers.kemasan_paper_bowl ? '✓ Paper Bowl<br/>' : ''}
                          {answers.kemasan_paper_bag ? '✓ Paper Bag makanan<br/>' : ''}
                          {answers.kemasan_plastik ? '✓ Plastik kemasan makanan<br/>' : ''}
                          {answers.kemasan_standing_pouch ? '✓ Standing Pouch / Zipper Pouch<br/>' : ''}
                          {answers.kemasan_botol ? '✓ Botol minuman / Botol saus<br/>' : ''}
                          {answers.kemasan_cup ? '✓ Cup minuman / Gelas kopi<br/>' : ''}
                          {answers.kemasan_kotak_kue ? '✓ Kotak kue / Cake Box<br/>' : ''}
                          {answers.kemasan_kotak_roti ? '✓ Kotak roti / Pastry Box<br/>' : ''}
                          {answers.kemasan_toples ? '✓ Toples / Jar makanan<br/>' : ''}
                          {answers.kemasan_foil ? '✓ Aluminium Foil / Food Tray<br/>' : ''}
                          {answers.kemasan_tas ? '✓ Tas belanja / Shopping Bag<br/>' : ''}
                          {answers.kemasan_stiker ? '✓ Stiker logo / Label produk<br/>' : ''}
                          {answers.kemasan_segel ? '✓ Segel kemasan / Tamper Seal<br/>' : ''}
                          {answers.kemasan_kartu_ucapan ? '✓ Kartu ucapan / Thank You Card<br/>' : ''}
                          {answers.kemasan_lainnya ? '✓ Lainnya' : ''}
                        </span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Desain Promosi & Identitas Visual</label>
                        <span className="checkout-summary-value">
                          {answers.promo_banner ? '✓ Banner / Spanduk usaha<br/>' : ''}
                          {answers.promo_neon_box ? '✓ Neon Box / Papan nama<br/>' : ''}
                          {answers.promo_standing_banner ? '✓ Standing Banner / X-Banner<br/>' : ''}
                          {answers.promo_menu ? '✓ Desain menu makanan dan minuman<br/>' : ''}
                          {answers.promo_daftar_harga ? '✓ Desain daftar harga<br/>' : ''}
                          {answers.promo_paket_catering ? '✓ Desain paket catering / Paket menu<br/>' : ''}
                          {answers.promo_katalog ? '✓ Desain katalog produk<br/>' : ''}
                          {answers.promo_brosur ? '✓ Brosur / Flyer promosi<br/>' : ''}
                          {answers.promo_voucher ? '✓ Voucher / Kupon pelanggan<br/>' : ''}
                          {answers.promo_konten ? '✓ Desain konten promosi<br/>' : ''}
                          {answers.promo_stiker_promo ? '✓ Desain stiker promo<br/>' : ''}
                          {answers.promo_lainnya ? '✓ Lainnya' : ''}
                        </span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Perlengkapan Operasional</label>
                        <span className="checkout-summary-value">
                          {answers.operasi_seragam ? '✓ Seragam karyawan<br/>' : ''}
                          {answers.operasi_apron ? '✓ Apron / Celemek<br/>' : ''}
                          {answers.operasi_topi ? '✓ Topi / Hairnet karyawan<br/>' : ''}
                          {answers.operasi_nota ? '✓ Nota pesanan<br/>' : ''}
                          {answers.operasi_label_tanggal ? '✓ Label tanggal produksi dan kedaluwarsa<br/>' : ''}
                          {answers.operasi_label_komposisi ? '✓ Label komposisi dan informasi produk<br/>' : ''}
                          {answers.operasi_kartu_member ? '✓ Kartu member / Loyalty Card<br/>' : ''}
                          {answers.operasi_stempel ? '✓ Stempel usaha<br/>' : ''}
                          {answers.operasi_lakban ? '✓ Lakban custom<br/>' : ''}
                          {answers.operasi_lainnya ? '✓ Lainnya' : ''}
                        </span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Aplikasi & Sistem Digital - Media Sosial</label>
                        <span className="checkout-summary-value">
                          {answers.digital_ig ? '✓ Pembuatan akun Instagram bisnis<br/>' : ''}
                          {answers.digital_fb ? '✓ Setup Facebook Page<br/>' : ''}
                          {answers.digital_tiktok ? '✓ Setup TikTok bisnis<br/>' : ''}
                          {answers.digital_feed_ig ? '✓ Desain feed Instagram<br/>' : ''}
                          {answers.digital_template_konten ? '✓ Template konten promosi<br/>' : ''}
                          {answers.digital_jasa_konten ? '✓ Jasa pembuatan konten<br/>' : ''}
                          {answers.digital_editing_video ? '✓ Editing video promosi<br/>' : ''}
                          {answers.digital_pengelolaan_sosmed ? '✓ Pengelolaan media sosial<br/>' : ''}
                          {answers.digital_iklan ? '✓ Iklan digital / Ads' : ''}
                        </span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Aplikasi & Sistem Digital - Website</label>
                        <span className="checkout-summary-value">
                          {answers.digital_web_profil ? '✓ Website profil usaha<br/>' : ''}
                          {answers.digital_web_katalog ? '✓ Website katalog makanan<br/>' : ''}
                          {answers.digital_web_pesanan ? '✓ Website pemesanan makanan<br/>' : ''}
                          {answers.digital_menu_qr ? '✓ Menu digital QR Code<br/>' : ''}
                          {answers.digital_web_catering ? '✓ Website catering / Pemesanan paket<br/>' : ''}
                          {answers.digital_order_wa ? '✓ Sistem order melalui WhatsApp<br/>' : ''}
                          {answers.digital_web_toko ? '✓ Website toko online' : ''}
                        </span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Aplikasi & Sistem Digital - Operasional</label>
                        <span className="checkout-summary-value">
                          {answers.digital_pos ? '✓ Aplikasi Kasir / POS<br/>' : ''}
                          {answers.digital_stok ? '✓ Aplikasi manajemen stok bahan baku<br/>' : ''}
                          {answers.digital_pesanan_catering ? '✓ Sistem pesanan catering<br/>' : ''}
                          {answers.digital_pencatatan ? '✓ Sistem pencatatan pembelian<br/>' : ''}
                          {answers.digital_resep ? '✓ Sistem manajemen resep / Food Cost<br/>' : ''}
                          {answers.digital_laporan ? '✓ Sistem laporan penjualan<br/>' : ''}
                          {answers.digital_dashboard ? '✓ Dashboard analisis bisnis<br/>' : ''}
                          {answers.digital_pelanggan ? '✓ Sistem manajemen pelanggan<br/>' : ''}
                          {answers.digital_multi_outlet ? '✓ Sistem multi-outlet / Cabang<br/>' : ''}
                          {answers.digital_otomatisasi_wa ? '✓ Otomatisasi WhatsApp' : ''}
                        </span>
                      </div>
                      {answers.kebutuhan_lainnya && (
                        <div className="checkout-summary-item checkout-summary-full">
                          <label>Kebutuhan Lainnya</label>
                          <span className="checkout-summary-value">{answers.kebutuhan_lainnya}</span>
                        </div>
                      )}
                      <div className="checkout-summary-item">
                        <label>Pengadaan Barang</label>
                        <span className="checkout-summary-value">{answers.pengadaan_pilihan}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Produk Utama</label>
                        <span className="checkout-summary-value">{answers.info_produk_utama}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>Jumlah Kebutuhan</label>
                        <span className="checkout-summary-value">{answers.info_jumlah}</span>
                      </div>
                      {answers.info_ukuran && (
                        <div className="checkout-summary-item">
                          <label>Ukuran</label>
                          <span className="checkout-summary-value">{answers.info_ukuran}</span>
                        </div>
                      )}
                      {answers.info_bahan && (
                        <div className="checkout-summary-item">
                          <label>Bahan</label>
                          <span className="checkout-summary-value">{answers.info_bahan}</span>
                        </div>
                      )}
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Lokasi Pengiriman</label>
                        <span className="checkout-summary-value">{answers.info_lokasi_pengiriman}</span>
                      </div>
                      {answers.info_referensi_desain && (
                        <div className="checkout-summary-item">
                          <label>Referensi Desain</label>
                          <span className="checkout-summary-value">{answers.info_referensi_desain}</span>
                        </div>
                      )}
                      <div className="checkout-summary-item">
                        <label>Target Selesai</label>
                        <span className="checkout-summary-value">{answers.info_target_selesai}</span>
                      </div>
                    </>
                  )}
                  {product.id === 'umkm-2' && (
                    <>
                      <div className="checkout-summary-item">
                        <label>Nama PT (3 Alternatif)</label>
                        <span className="checkout-summary-value">{answers.nama_pt}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Alamat Kantor PT</label>
                        <span className="checkout-summary-value">{String(answers.alamat_kantor ?? '')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Bukti Alamat Kantor</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.bukti_alamat ?? []).map(f => f.name).join(', ')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>KBLI</label>
                        <span className="checkout-summary-value">{answers.kbli}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>Modal Disetor</label>
                        <span className="checkout-summary-value">{answers.modal_disetor}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Struktur Saham</label>
                        <span className="checkout-summary-value">{answers.struktur_saham}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Direksi & Komisaris</label>
                        <span className="checkout-summary-value">{answers.direksi_komisaris}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>KTP Direksi & Komisaris</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.ktp_direktur ?? []).map(f => f.name).join(', ')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>NPWP Direksi & Komisaris</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.npwp_direktur ?? []).map(f => f.name).join(', ')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Bukti Setoran Modal</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.bukti_setoran ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Akta Pendirian Lama</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.akta_pendirian ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>SK AHU Lama</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.sk_pengesahan ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>NPWP Perusahaan Lama</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.npwp_perusahaan ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>NIB Lama</label>
                        <span className="checkout-summary-value">{answers.nib_lama || 'Belum ada'}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>WhatsApp</label>
                        <span className="checkout-summary-value">{answers.whatsapp_aktif}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>Email</label>
                        <span className="checkout-summary-value">{answers.email_aktif}</span>
                      </div>
                    </>
                  )}
                  {product.id === 'umkm-3' && (
                    <>
                      <div className="checkout-summary-item">
                        <label>Nama CV (3 Alternatif)</label>
                        <span className="checkout-summary-value">{answers.nama_cv}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Alamat Kantor CV</label>
                        <span className="checkout-summary-value">{String(answers.alamat_kantor ?? '')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Bukti Alamat Kantor</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.bukti_alamat ?? []).map(f => f.name).join(', ')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>KBLI</label>
                        <span className="checkout-summary-value">{answers.kbli}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Modal & Bagi Hasil</label>
                        <span className="checkout-summary-value">{answers.modal_cv}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Sekutu & Pengurus</label>
                        <span className="checkout-summary-value">{answers.sekutu_pengurus}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>KTP Sekutu & Pengurus</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.ktp_sekutu ?? []).map(f => f.name).join(', ')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>NPWP Sekutu & Pengurus</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.npwp_sekutu ?? []).map(f => f.name).join(', ')}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Akta CV Lama</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.akta_pendirian ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>Bukti AHU Lama</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.bukti_pendaftaran_ahu ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item checkout-summary-full">
                        <label>NPWP CV Lama</label>
                        <span className="checkout-summary-value">{Object.values(umkmUploads.npwp_cv ?? []).map(f => f.name).join(', ') || 'Belum diupload'}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>NIB Lama</label>
                        <span className="checkout-summary-value">{answers.nib_lama || 'Belum ada'}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>WhatsApp</label>
                        <span className="checkout-summary-value">{answers.whatsapp_aktif}</span>
                      </div>
                      <div className="checkout-summary-item">
                        <label>Email</label>
                        <span className="checkout-summary-value">{answers.email_aktif}</span>
                      </div>
                    </>
                  )}
                  <div className="checkout-summary-item">
                    <label>Persetujuan Data</label>
                    <span className="checkout-summary-value">{answers.setuju_data === true ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="checkout-summary-item">
                    <label>Persetujuan Privasi</label>
                    <span className="checkout-summary-value">{answers.setuju_privasi === true ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="checkout-summary-item">
                    <label>Nama Pemesan</label>
                    <span className="checkout-summary-value">{contactName.trim()}</span>
                  </div>
                  <div className="checkout-summary-item">
                    <label>Nomor HP Pemesan</label>
                    <span className="checkout-summary-value">{phone.trim()}</span>
                  </div>
                  <div className="checkout-summary-item">
                    <label>Pembayaran</label>
                    <span className="checkout-summary-value">{PAYMENT_METHODS.find(m => m.value === paymentMethod)?.label ?? paymentMethod}</span>
                  </div>
                  {note.trim() && (
                  <div className="checkout-summary-item checkout-summary-full">
                    <label>Catatan</label>
                    <span className="checkout-summary-value">{note.trim()}</span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="checkout-summary-item">
                  <label>Produk</label>
                  <span className="checkout-summary-value">{product.name}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Kategori</label>
                  <span className="checkout-summary-value">{categoryLabel}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Paket</label>
                  <span className="checkout-summary-value">
                    {selectedPlan?.name ?? 'Standar'}
                  </span>
                </div>
                <div className="checkout-summary-item">
                  <label>Harga</label>
                  <span className="checkout-summary-value checkout-summary-price">{formatRupiah(selectedPrice)}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Pembayaran</label>
                  <span className="checkout-summary-value">{PAYMENT_METHODS.find(m => m.value === paymentMethod)?.label ?? paymentMethod}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Nama</label>
                  <span className="checkout-summary-value">{contactName.trim()}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Email</label>
                  <span className="checkout-summary-value">{email.trim()}</span>
                </div>
                <div className="checkout-summary-item">
                  <label>Nomor HP</label>
                  <span className="checkout-summary-value">{phone.trim()}</span>
                </div>
              </>
            )}
          </div>

          <div className="checkout-summary-payment">
            {isConsultation ? (
              <>
                <h3 className="checkout-section-title">Alur Konsultasi & Penawaran</h3>
                <div className="checkout-payment-card">
                  <ol className="checkout-consultation-steps">
                    <li>
                      <strong>1. Konsultasi</strong>
                      <span>Kami akan mencatat kebutuhan Anda dan mengajukan penawaran harga sesuai spesifikasi.</span>
                    </li>
                    <li>
                      <strong>2. Penawaran Harga</strong>
                      <span>Admin akan mengirimkan penawaran dengan rincian biaya dan estimasi waktu pengerjaan.</span>
                    </li>
                    <li>
                      <strong>3. Persetujuan Pelanggan</strong>
                      <span>Anda menyetujui penawaran sebelum lanjut ke tahap pembayaran.</span>
                    </li>
                    <li>
                      <strong>4. Transfer Lunas</strong>
                      <span>Setelah persetujuan, transfer manual lunas penuh sesuai instruksi dan unggah bukti transfer untuk diverifikasi admin.</span>
                    </li>
                  </ol>
                  <div className="checkout-payment-note">
                    <p>
                      Harga akan ditentukan setelah konsultasi awal. Tidak ada instruksi pembayaran Rp0 yang terbit pada tahap ini.
                      Pembayaran manual lunas penuh dengan bukti wajib dan verifikasi admin hanya dilakukan setelah penawaran disetujui.
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h3 className="checkout-section-title">Instruksi Pembayaran</h3>
                <div className="checkout-payment-card">
                  <div className="checkout-payment-method">
                    <span className="checkout-payment-icon" aria-hidden="true">💳</span>
                    <span className="checkout-payment-label">
                      {PAYMENT_METHODS.find((m) => m.value === paymentMethod)?.label ?? paymentMethod.toUpperCase()}
                    </span>
                  </div>
                  {activeInstruction ? (
                    <>
                      <div className="checkout-payment-account">
                        <label>{activeInstruction.accountLabel || 'Rekening / Nomor'}</label>
                        <div className="checkout-payment-account-detail">
                          <span className="checkout-payment-account-value">{activeInstruction.accountDetail}</span>
                          {activeInstruction.accountDetail && activeInstruction.accountDetail !== '-' && (
                            <button
                              type="button"
                              className="btn-outline btn-sm"
                              onClick={() => void navigator.clipboard?.writeText(activeInstruction.accountDetail)}
                            >
                              Salin
                            </button>
                          )}
                        </div>
                      </div>
                      {activeInstruction.instructions && (
                        <div className="checkout-payment-account">
                          <label>Petunjuk</label>
                          <p className="checkout-help">{activeInstruction.instructions}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="checkout-help">
                      Instruksi pembayaran untuk metode ini akan tampil di halaman konfirmasi setelah pesanan dibuat.
                    </p>
                  )}
                  <div className="checkout-payment-total">
                    <label>Total yang harus dibayar</label>
                    <span className="checkout-payment-total-value">{formatRupiah(selectedPrice)}</span>
                  </div>
                </div>
                <div className="checkout-payment-note">
                  <p>
                    Setelah membuat pesanan, transfer <strong>lunas penuh</strong> sesuai instruksi di halaman konfirmasi,
                    lalu unggah bukti transfer di halaman <strong>Lacak Pesanan</strong> memakai kode order dan token akses.
                    Admin memverifikasi bukti sebelum pesanan diproses.
                  </p>
                </div>
              </>
            )}
          </div>

          {note.trim() && (
            <div className="checkout-summary-item checkout-summary-full">
              <label>Catatan</label>
              <span className="checkout-summary-value">{note.trim()}</span>
            </div>
          )}

          <div className="checkout-summary-note">
            {orderKind === 'ebook' ? (
              <>
                <p>
                  Setelah pembayaran diverifikasi admin, akses unduhan ebook tersedia di halaman{' '}
                  <strong>Lacak Pesanan</strong> dan petunjuk pengiriman diinformasikan via WhatsApp/email.
                </p>
                <p className="checkout-summary-demo-note">
                  {import.meta.env.DEV ? 'Mode demo: data hanya tersimpan di sesi browser ini.' : ''}
                </p>
              </>
            ) : isConsultation ? (
              <>
                <p>
                  Pesanan Anda akan diproses melalui <strong>alur konsultasi</strong> — kami akan
                  mengajukan penawaran harga setelah menerima data Anda. Pembayaran transfer manual
                  lunas penuh hanya dilakukan setelah penawaran disetujui, dengan bukti wajib dan
                  verifikasi admin.
                </p>
                {hasPreview && <p><strong>Pratinjau:</strong> Akan dikirim untuk persetujuan sebelum finalisasi.</p>}
                {hasRevisions && <p><strong>Revisi:</strong> Tersedia sesuai kebijakan produk.</p>}
                <p className="checkout-summary-demo-note">
                  {import.meta.env.DEV ? 'Mode demo: data hanya tersimpan di sesi browser ini.' : ''}
                </p>
              </>
            ) : (
              <>
                <p>
                  Pembayaran dilakukan dengan <strong>transfer manual lunas penuh</strong> (DANA/OVO/QRIS).
                  Instruksi pembayaran tersedia di halaman konfirmasi setelah pesanan dibuat.
                </p>
                {hasPreview && <p><strong>Pratinjau:</strong> Akan dikirim untuk persetujuan sebelum finalisasi.</p>}
                {hasRevisions && <p><strong>Revisi:</strong> Tersedia sesuai kebijakan produk.</p>}
                <p className="checkout-summary-demo-note">
                  {import.meta.env.DEV ? 'Mode demo: data hanya tersimpan di sesi browser ini.' : ''}
                </p>
              </>
            )}
          </div>

          <div className="checkout-actions">
            <button type="button" className="btn-outline" onClick={goPrev}>
              ← Kembali
            </button>
            <button type="button" className="btn-primary btn-lg" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Membuat pesanan…' : 'Kirim Pesanan & Bayar'}
            </button>
          </div>

          {generalError && (
            <div className="checkout-alert" role="alert">{generalError}</div>
          )}
        </div>
      )}
    </div>
  )
}
