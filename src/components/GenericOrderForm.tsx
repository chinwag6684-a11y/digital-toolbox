import { useId, useState, type FormEvent } from 'react'
import { createGenericOrder, OrderApiError, type CreatedGenericOrderResult } from '../lib/orders/api'
import { formatRupiah, type Product } from '../data/products'
import {
  type OrderKind,
  ORDER_KIND_LABELS,
  ORDER_KIND_HAS_PREVIEW,
  ORDER_KIND_HAS_REVISIONS,
  type PaymentMethod,
  PAYMENT_METHODS,
} from '../lib/orders/generic'
import './GenericOrderForm.css'

interface GenericOrderFormProps {
  product: Product
  selectedPlanId: string
  onSuccess: (result: CreatedGenericOrderResult) => void
}

type FieldValue = string | number | boolean | string[] | null
type FieldValues = Record<string, FieldValue>

interface FormField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'select' | 'radio' | 'checkbox' | 'date' | 'file' | 'url'
  placeholder?: string
  helpText?: string
  required: boolean
  options?: string[]
  validation?: Record<string, unknown>
  fullWidth?: boolean
}

const FIELD_LABELS: Record<string, string> = {
  // Common
  business_name: 'Nama Bisnis / Usaha',
  business_type: 'Jenis Usaha',
  contact_person: 'Nama Kontak',
  contact_phone: 'Nomor HP Kontak',
  contact_email: 'Email Kontak',
  
  // Website
  website_type: 'Jenis Website',
  page_count: 'Jumlah Halaman',
  domain_status: 'Status Domain & Hosting',
  customer_materials: 'Materi yang Disediakan',
  features_needed: 'Fitur yang Dibutuhkan',
  reference_urls: 'Referensi Website',
  
  // Aplikasi
  app_category: 'Kategori Aplikasi',
  app_platform: 'Platform Target',
  integration_needs: 'Kebutuhan Integrasi',
  user_roles: 'Peran Pengguna',
  data_migration: 'Migrasi Data',
  
  // AI Applications
  ai_app_category: 'Kategori AI App',
  subscription_plan: 'Paket Berlangganan',
  team_size: 'Ukuran Tim',
  api_usage: 'Estimasi Penggunaan API',
  
  // Prompt & AI Tools
  prompt_category: 'Kategori Prompt',
  prompt_format: 'Format Output',
  use_case: 'Kasus Penggunaan',
  
  // Konten Media Sosial
  content_type: 'Jenis Konten',
  platforms: 'Platform Media Sosial',
  posting_frequency: 'Frekuensi Posting',
  brand_voice: 'Tone of Voice',
  content_pillars: 'Pilar Konten',
  
  // Presentasi & Slide
  presentation_type: 'Jenis Presentasi',
  slide_count: 'Jumlah Slide',
  audience: 'Audiens',
  branding_assets: 'Aset Branding Tersedia',
  
  // Dokumen & Legalitas
  document_type: 'Jenis Dokumen',
  legal_category: 'Kategori Legal',
  jurisdiction: 'Yurisdiksi',
  parties_involved: 'Pihak Terkait',
  
  // Identitas & Mockup
  design_type: 'Jenis Desain',
  mockup_type: 'Jenis Mockup',
  brand_guidelines: 'Pedoman Brand',
  color_preferences: 'Preferensi Warna',
  style_preferences: 'Preferensi Gaya',
  
  // AI Automation
  automation_type: 'Jenis Otomasi',
  trigger_type: 'Tipe Trigger',
  integration_apps: 'Aplikasi Terintegrasi',
  workflow_steps: 'Langkah Workflow',
  
  // Analisis & Strategi
  analysis_type: 'Jenis Analisis',
  business_stage: 'Tahap Bisnis',
  focus_areas: 'Area Fokus',
  deliverable_format: 'Format Deliverable',
  
  // Google Bisnis & Maps
  business_name_gbp: 'Nama Bisnis di Google',
  business_address: 'Alamat Bisnis',
  business_category_gbp: 'Kategori Bisnis',
  photos_provided: 'Foto Disediakan',
  
  // UMKM & Business Support
  support_category: 'Kategori Dukungan',
  business_license_status: 'Status Izin Usaha',
  employee_count: 'Jumlah Karyawan',
  monthly_revenue: 'Omset Bulanan',
}

function getFieldsForCategory(category: string): FormField[] {
  const baseFields: FormField[] = [
    { key: 'business_name', label: FIELD_LABELS.business_name, type: 'text', placeholder: 'Nama bisnis/usaha Anda', required: false },
    { key: 'contact_person', label: FIELD_LABELS.contact_person, type: 'text', placeholder: 'Nama kontak person', required: false },
    { key: 'contact_phone', label: FIELD_LABELS.contact_phone, type: 'phone', placeholder: '+62 8xx xxxx xxxx', required: false },
    { key: 'contact_email', label: FIELD_LABELS.contact_email, type: 'email', placeholder: 'email@bisnis.id', required: false },
  ]

  switch (category) {
    case 'website':
      return [
        ...baseFields,
        { key: 'website_type', label: FIELD_LABELS.website_type, type: 'select', options: ['Landing Page', 'Profil Perusahaan', 'E-commerce', 'Booking/Reservasi', 'Blog/Portal', 'Lainnya'], required: true },
        { key: 'page_count', label: FIELD_LABELS.page_count, type: 'number', placeholder: 'Contoh: 5', required: true },
        { key: 'domain_status', label: FIELD_LABELS.domain_status, type: 'select', options: ['Belum punya domain/hosting', 'Punya domain, butuh hosting', 'Punya domain & hosting sendiri', 'Gunakan subdomain DigitalBox'], required: true },
        { key: 'customer_materials', label: FIELD_LABELS.customer_materials, type: 'textarea', placeholder: 'Logo, foto, teks, warna brand, dll.', required: false, fullWidth: true },
        { key: 'features_needed', label: FIELD_LABELS.features_needed, type: 'textarea', placeholder: 'Form kontak, blog, galeri, chat, dll.', required: false, fullWidth: true },
        { key: 'reference_urls', label: FIELD_LABELS.reference_urls, type: 'textarea', placeholder: 'Satu URL per baris', required: false, fullWidth: true },
      ]
    case 'aplikasi':
      return [
        ...baseFields,
        { key: 'app_category', label: FIELD_LABELS.app_category, type: 'select', options: ['Retail/POS', 'Kuliner/Cafe', 'Layanan/Booking', 'Kantor/HR', 'Pendidikan', 'Lainnya'], required: true },
        { key: 'app_platform', label: FIELD_LABELS.app_platform, type: 'select', options: ['Web App', 'Mobile App (Android/iOS)', 'Desktop', 'Semua platform'], required: true },
        { key: 'integration_needs', label: FIELD_LABELS.integration_needs, type: 'textarea', placeholder: 'Payment gateway, accounting, CRM, dll.', required: false, fullWidth: true },
        { key: 'user_roles', label: FIELD_LABELS.user_roles, type: 'textarea', placeholder: 'Admin, kasir, manajer, staff, dll.', required: false, fullWidth: true },
        { key: 'data_migration', label: FIELD_LABELS.data_migration, type: 'radio', options: ['Tidak ada', 'Dari Excel/CSV', 'Dari sistem lama', 'Butuh bantuan migrasi'], required: true },
      ]
    case 'ai-tools-automation':
      return [
        ...baseFields,
        { key: 'ai_app_category', label: FIELD_LABELS.ai_app_category, type: 'select', options: ['Productivity', 'Education', 'Small Business', 'Content Creation', 'Document Processing'], required: true },
        { key: 'subscription_plan', label: FIELD_LABELS.subscription_plan, type: 'select', options: ['Starter (Rp19rb/bln)', 'Basic (Rp39rb/bln)', 'Pro (Rp79rb/bln)', 'Business (Rp149rb/bln)'], required: true },
        { key: 'team_size', label: FIELD_LABELS.team_size, type: 'number', placeholder: 'Jumlah user', required: true },
        { key: 'api_usage', label: FIELD_LABELS.api_usage, type: 'select', options: ['Ringan (<10rb/bln)', 'Sedang (10rb-100rb/bln)', 'Berat (>100rb/bln)'], required: true },
      ]
    case 'konten-medsos':
      return [
        ...baseFields,
        { key: 'content_type', label: FIELD_LABELS.content_type, type: 'select', options: ['Content Calendar', 'Social Media Posts', 'Video/Reels Script', 'Copywriting', 'Campaign Strategy', 'Design Assets'], required: true },
        { key: 'platforms', label: FIELD_LABELS.platforms, type: 'select', options: ['Instagram', 'TikTok', 'LinkedIn', 'Facebook', 'Twitter/X', 'YouTube Shorts', 'Semua platform'], required: true },
        { key: 'posting_frequency', label: FIELD_LABELS.posting_frequency, type: 'select', options: ['Harian', '3x seminggu', 'Seminggu', 'Bulanan', 'Custom'], required: true },
        { key: 'brand_voice', label: FIELD_LABELS.brand_voice, type: 'select', options: ['Profesional', 'Friendly/Casual', 'Inspiratif', 'Edukatif', 'Promosif', 'Custom'], required: true },
        { key: 'content_pillars', label: FIELD_LABELS.content_pillars, type: 'textarea', placeholder: 'Contoh: Edukasi produk, Testimoni, Tips, Promo', required: false, fullWidth: true },
      ]
    case 'presentasi-slide':
      return [
        ...baseFields,
        { key: 'presentation_type', label: FIELD_LABELS.presentation_type, type: 'select', options: ['Pitch Deck Investor', 'Company Profile', 'Proposal Bisnis', 'Laporan Bulanan/Tahunan', 'Materi Training', 'Infografis', 'Lainnya'], required: true },
        { key: 'slide_count', label: FIELD_LABELS.slide_count, type: 'number', placeholder: 'Jumlah slide', required: true },
        { key: 'audience', label: FIELD_LABELS.audience, type: 'select', options: ['Investor', 'Klien/Calon Klien', 'Internal Team', 'Publik Umum', 'Pemerintah/Regulator'], required: true },
        { key: 'branding_assets', label: FIELD_LABELS.branding_assets, type: 'radio', options: ['Sudah punya brand guideline', 'Punya logo saja', 'Belum punya aset branding', 'Butuh buat branding dulu'], required: true },
      ]
    case 'dokumen-legalitas':
      return [
        ...baseFields,
        { key: 'document_type', label: FIELD_LABELS.document_type, type: 'select', options: ['Proposal', 'Laporan', 'Surat Resmi', 'SOP', 'Perjanjian/Kontrak', 'Company Profile', 'Job Description', 'SWOT Analysis', 'Business Plan', 'Lainnya'], required: true },
        { key: 'legal_category', label: FIELD_LABELS.legal_category, type: 'select', options: ['Umum', 'Ketenagakerjaan', 'Perdata', 'Pajak', 'Perizinan', 'Korporasi', 'Kekayaan Intelektual'], required: false },
        { key: 'jurisdiction', label: FIELD_LABELS.jurisdiction, type: 'select', options: ['Indonesia (UU/Lokal)', 'Internasional', 'Khusus Daerah'], required: false },
        { key: 'parties_involved', label: FIELD_LABELS.parties_involved, type: 'textarea', placeholder: 'Pihak-pihak yang terlibat', required: false, fullWidth: true },
      ]
    case 'identitas-mockup':
      return [
        ...baseFields,
        { key: 'design_type', label: FIELD_LABELS.design_type, type: 'select', options: ['Logo & Brand', 'Brand Identity Kit', 'Kemasan & Label', 'Merchandise', 'Branding Toko', 'Corporate Identity', 'Pendidikan/Organisasi', 'Mockup Produk'], required: true },
        { key: 'mockup_type', label: FIELD_LABELS.mockup_type, type: 'select', options: ['Kemasan', 'Baju/Mug/Tas', 'Stiker/Label', 'Billboard/Spanduk', 'Digital Device', 'Lainnya'], required: false },
        { key: 'brand_guidelines', label: FIELD_LABELS.brand_guidelines, type: 'radio', options: ['Sudah punya brand guideline', 'Punya logo & warna', 'Hanya punya nama', 'Butuh buat dari nol'], required: true },
        { key: 'color_preferences', label: FIELD_LABELS.color_preferences, type: 'textarea', placeholder: 'Kode warna / moodboard / referensi', required: false, fullWidth: true },
        { key: 'style_preferences', label: FIELD_LABELS.style_preferences, type: 'select', options: ['Minimalis', 'Modern', 'Klasik/Elegan', 'Playful/Colorful', 'Professional/Corporate', 'Custom'], required: false },
      ]
    case 'analisis-strategi':
      return [
        ...baseFields,
        { key: 'analysis_type', label: FIELD_LABELS.analysis_type, type: 'select', options: ['SWOT Analysis', 'Market Research', 'Competitor Analysis', 'Business Model Canvas', 'Financial Projection', 'Growth Strategy', 'Digital Transformation'], required: true },
        { key: 'business_stage', label: FIELD_LABELS.business_stage, type: 'select', options: ['Ide/Pre-seed', 'Startup/Early', 'Growth/Scaling', 'Mature/Optimization', 'Turnaround'], required: true },
        { key: 'focus_areas', label: FIELD_LABELS.focus_areas, type: 'textarea', placeholder: 'Area yang ingin dianalisis', required: true, fullWidth: true },
        { key: 'deliverable_format', label: FIELD_LABELS.deliverable_format, type: 'select', options: ['PDF Report', 'PowerPoint', 'Excel Dashboard', 'Notion/Document', 'Video Presentasi'], required: true },
      ]
    case 'kebutuhan-usaha':
      return [
        ...baseFields,
        { key: 'support_category', label: FIELD_LABELS.support_category, type: 'select', options: ['Branding & Identitas', 'Dokumen & Administrasi', 'Google & Digital', 'Percetakan & Packaging', 'Promosi & Perlengkapan', 'Legalitas & Pendampingan'], required: true },
        { key: 'business_license_status', label: FIELD_LABELS.business_license_status, type: 'select', options: ['Belum punya', 'Proses NIB', 'Sudah NIB', 'Sudah SIUP/TDP', 'Perusahaan (PT/CV)'], required: true },
        { key: 'employee_count', label: FIELD_LABELS.employee_count, type: 'number', placeholder: 'Jumlah karyawan', required: false },
        { key: 'monthly_revenue', label: FIELD_LABELS.monthly_revenue, type: 'select', options: ['< Rp10jt', 'Rp10jt - 50jt', 'Rp50jt - 200jt', 'Rp200jt - 1M', '> Rp1M'], required: false },
      ]
    default:
      return baseFields
  }
}

export function GenericOrderForm({ product, selectedPlanId, onSuccess }: GenericOrderFormProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [contactName, setContactName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [answers, setAnswers] = useState<FieldValues>({})
  const [consent, setConsent] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const category = product.category
  const orderKind = category as OrderKind
  const categoryLabel = ORDER_KIND_LABELS[orderKind] || category
  const hasPreview = ORDER_KIND_HAS_PREVIEW[orderKind]
  const hasRevisions = ORDER_KIND_HAS_REVISIONS[orderKind]

  const categoryFields = getFieldsForCategory(category)

  // Validation
  function validateClient(): Record<string, string> {
    const next: Record<string, string> = {}
    if (!contactName.trim()) next.contact_name = 'Nama lengkap wajib diisi.'
    else if (contactName.trim().length > 100) next.contact_name = 'Nama terlalu panjang (maksimal 100 karakter).'
    if (!email.trim()) next.email = 'Alamat email wajib diisi.'
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Format email belum benar. Contoh: nama@bisnis.id.'
    if (businessName.trim().length > 150) next.business_name = 'Nama bisnis terlalu panjang (maksimal 150 karakter).'
    if (!phone.trim()) {
      next.phone = 'Nomor HP/WhatsApp wajib diisi agar link/produk dapat dikirimkan ke Anda.'
    } else if (!WHATSAPP_RE.test(phone.trim())) {
      next.phone = 'Nomor HP/WhatsApp belum benar. Gunakan angka, spasi, tanda -, atau awalan +.'
    }
    for (const field of categoryFields) {
      const value = answers[field.key]
      if (field.required && (!value || (typeof value === 'string' && !value.trim()))) {
        next[field.key] = `${field.label.replace(/\s*\*$/, '')} wajib diisi.`
      }
    }
    if (!consent) {
      next.consent = 'Centang persetujuan kontak terlebih dahulu agar kami dapat menghubungi Anda.'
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
    }
    for (const field of categoryFields) {
      if (answers[field.key] !== undefined && answers[field.key] !== null && answers[field.key] !== '') {
        intake[field.key] = answers[field.key]
      }
    }
    return intake
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const clientErrors = validateClient()
    setErrors(clientErrors)
    setGeneralError(null)
    if (Object.keys(clientErrors).length > 0) return

    setSubmitting(true)
    try {
      const intakeData = buildIntakeData()
      const result = await createGenericOrder({
        productId: product.id,
        planId: selectedPlanId,
        orderKind,
        paymentMethod,
        customerName: contactName.trim(),
        customerEmail: email.trim().toLowerCase() || null,
        customerWhatsapp: phone.trim(),
        intakeData,
        estimate: null,
      })
      onSuccess(result)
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

  const fieldId = (name: string) => `order-${uid}-${name}`
  const errorId = (name: string) => `order-${uid}-${name}-error`

  return (
    <form className="generic-order-form" onSubmit={handleSubmit} noValidate>
      <h2 className="order-form-title">Formulir Pesanan {categoryLabel}</h2>
      <p className="order-form-desc">
        Isi data berikut untuk memesan <strong>{product.name}</strong>. 
        Harga sudah termasuk layanan standar. Revisi gratis: {hasRevisions ? 'tersedia' : 'tidak tersedia'}.
      </p>

      {product.plans && product.plans.length > 1 && (
        <div className="order-plan-summary">
          <p><strong>Paket dipilih:</strong> {product.plans.find(p => p.id === selectedPlanId)?.name}</p>
          <p><strong>Harga:</strong> {formatRupiah(product.plans.find(p => p.id === selectedPlanId)?.priceAmount ?? product.price)}</p>
          {product.estimatedDays > 0 && <p><strong>Estimasi pengerjaan:</strong> ±{product.estimatedDays} hari kerja</p>}
          {hasPreview && <p><strong>Pratinjau:</strong> Akan dikirim untuk persetujuan sebelum finalisasi</p>}
          {hasRevisions && <p><strong>Revisi:</strong> Tersedia sesuai kebijakan produk</p>}
        </div>
      )}

      {generalError && (
        <div className="order-form-alert" role="alert">{generalError}</div>
      )}

      <div className="order-form-grid">
        <div className="order-form-field">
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

        <div className="order-form-field">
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

        <div className="order-form-field">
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
          {errors.email && <p className="field-error" id={errorId('email')} role="alert">{errors.email}</p>}
        </div>

        <div className="order-form-field">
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

        <div className="order-form-field">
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
      </div>

      {categoryFields.length > 0 && (
        <>
          <h3 className="order-form-section-title">Detail Khusus {categoryLabel}</h3>
          <div className="order-form-grid">
            {categoryFields.map((field) => (
              <div
                key={field.key}
                className={`order-form-field${field.fullWidth || field.type === 'textarea' ? ' order-form-field-full' : ''}`}
              >
                <label htmlFor={fieldId(field.key)}>
                  {field.label}
                  {field.required && <span className="required-mark">*</span>}
                </label>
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
                {field.helpText && <p className="field-help">{field.helpText}</p>}
                {errors[field.key] && <p className="field-error" id={errorId(field.key)} role="alert">{errors[field.key]}</p>}
              </div>
            ))}
          </div>
        </>
      )}

      <div className="order-form-field order-form-consent">
        <label htmlFor={fieldId('consent')}>
          <input
            id={fieldId('consent')}
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? errorId('consent') : undefined}
            required
          />
          <span>
            Saya bersedia dihubungi via WhatsApp dan/atau email mengenai pesanan ini. *
          </span>
        </label>
        {errors.consent && <p className="field-error" id={errorId('consent')} role="alert">{errors.consent}</p>}
      </div>

      <div className="hp-field" aria-hidden="true">
        <label htmlFor={fieldId('website')}>
          Website (abaikan)
          <input
            id={fieldId('website')}
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </label>
      </div>

      <button type="submit" className="btn-primary btn-lg order-form-submit" disabled={submitting}>
        {submitting ? 'Mengirim Pesanan…' : 'Kirim Pesanan'}
      </button>

      <p className="order-form-privacy-note">
        Data hanya digunakan untuk menindaklanjuti pesanan Anda. *wajib diisi
      </p>
    </form>
  )
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const WHATSAPP_RE = /^[+0-9][0-9\s\-()]{7,29}$/