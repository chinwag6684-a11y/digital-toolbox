import {
  WEBSITE_TYPE_LABELS,
  type OrderFlowType,
  type UndanganDesainDetails,
} from '../data/products'

export type InquiryMode = 'order' | 'consultation' | 'general'

export interface InquiryCategoryField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'date' | 'number'
  required: boolean
  placeholder?: string
  options?: string[]
  fullWidth?: boolean
}

export const INQUIRY_FIELDS_BY_FLOW: Record<OrderFlowType, InquiryCategoryField[]> = {
  'instant-download': [],
  'custom-design': [    {
      key: 'jenis_format',
      label: 'Jenis / format yang diinginkan *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: undangan cetak A5, logo monogram, konten 12 feed',
    },
    {
      key: 'tema_referensi',
      label: 'Tema, gaya, atau referensi desain',
      type: 'text',
      required: false,
      placeholder: 'Contoh: rustic krem-cokelat, gaya minimalis hitam-putih',
    },
    {
      key: 'bahan_spesifikasi',
      label: 'Bahan & spesifikasi cetak (khusus cetak)',
      type: 'text',
      required: false,
      placeholder: 'Contoh: art carton 260gsm, laminasi doff',
    },
    {
      key: 'jumlah',
      label: 'Jumlah (khusus cetak)',
      type: 'number',
      required: false,
      placeholder: 'Contoh: 300',
    },
    {
      key: 'data_acara',
      label: 'Data acara / nama & tanggal (bila undangan)',
      type: 'text',
      required: false,
      placeholder: 'Contoh: Akmal & Sinta, 14 Februari 2027, Bandung',
    },
    {
      key: 'tautan_berkas',
      label: 'Tautan foto / referensi yang sudah ada',
      type: 'text',
      required: false,
      placeholder: 'https://… (Google Drive/dll — berkas lain menyusul setelah kami hubungi)',
      fullWidth: true,
    },
  ],
  'website-app-automation': [
    {
      key: 'tujuan',
      label: 'Tujuan website / aplikasi / automation *',
      type: 'textarea',
      required: true,
      placeholder: 'Contoh: company profile untuk menarik calon klien jasa konstruksi',
      fullWidth: true,
    },
    {
      key: 'fitur_utama',
      label: 'Fitur utama yang dibutuhkan',
      type: 'textarea',
      required: false,
      placeholder: 'Contoh: katalog produk, formulir penawaran, pembayaran online, dashboard admin',
      fullWidth: true,
    },
    {
      key: 'referensi',
      label: 'Contoh referensi situs/aplikasi',
      type: 'text',
      required: false,
      placeholder: 'Contoh: tautan situs kompetitor yang Anda sukai',
    },
    {
      key: 'domain_hosting',
      label: 'Domain & hosting',
      type: 'text',
      required: false,
      placeholder: 'Contoh: sudah punya domain, hosting belum',
    },
    {
      key: 'konten_siap',
      label: 'Konten (teks & foto) sudah disiapkan?',
      type: 'select',
      required: false,
      options: ['Sudah lengkap', 'Sebagian sudah ada', 'Belum — perlu bantuan'],
    },
    {
      key: 'target_tanggal',
      label: 'Target tanggal (perkiraan)',
      type: 'date',
      required: false,
    },
    {
      key: 'perkiraan_anggaran',
      label: 'Perkiraan anggaran (opsional)',
      type: 'text',
      required: false,
      placeholder: 'Contoh: Rp10–20 juta',
    },
  ],
  'analysis-consultation': [
    {
      key: 'topik_fokus',
      label: 'Topik / fokus yang ingin diperiksa *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: audit performa iklan Meta & SEO website',
    },
    {
      key: 'data_tersedia',
      label: 'Data / akses yang tersedia',
      type: 'textarea',
      required: false,
      placeholder: 'Contoh: Google Analytics 4, Search Console, akses CMS (viewer)',
      fullWidth: true,
    },
    {
      key: 'tujuan_bisnis',
      label: 'Tujuan bisnis 6–12 bulan',
      type: 'text',
      required: false,
      placeholder: 'Contoh: menaikkan leads dari kontak WhatsApp 2x lipat',
    },
    {
      key: 'jadwal_preferensi',
      label: 'Preferensi jadwal sesi *',
      type: 'select',
      required: true,
      options: ['Senin–Jumat pagi', 'Senin–Jumat siang/sore', 'Akhir pekan', 'Fleksibel — ikuti jadwal tim'],
    },
    {
      key: 'kompetitor',
      label: 'Kompetitor utama (opsional)',
      type: 'text',
      required: false,
      placeholder: 'Contoh: nama bisnis/domain kompetitor',
    },
  ],
  'legalitas-pengurusan': [],
  'brand-identity-kuliner': [],
}

export function getInquiryFields(orderFlow?: OrderFlowType): InquiryCategoryField[] {
  return orderFlow ? INQUIRY_FIELDS_BY_FLOW[orderFlow] : []
}

export function getModeForProduct(needsConsultation: boolean): InquiryMode {
  return needsConsultation ? 'consultation' : 'order'
}

/**
 * Field intake khusus kategori Undangan & Desain (mode order). Field cetak
 * (bahan/ukuran/jumlah/alamat) hanya disertakan bila produk secara eksplisit
 * menawarkan hasil cetak fisik; produk digital/siap cetak tidak menampilkannya.
 * Unggah berkas nyata belum tersedia — foto memakai tautan yang sudah ada,
 * tim meminta berkas melalui kontak setelah pesanan diterima.
 */
export function getUndanganDesainFields(
  details: UndanganDesainDetails | null | undefined,
): InquiryCategoryField[] {
  const fields: InquiryCategoryField[] = [
    {
      key: 'jenis_acara',
      label: 'Jenis acara *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: Pernikahan, khitanan, ulang tahun',
    },
    {
      key: 'nama_dicantumkan',
      label: 'Nama yang dicantumkan pada undangan *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: Akmal & Sinta',
    },
    {
      key: 'tanggal_acara',
      label: 'Tanggal & waktu acara *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: Sabtu, 14 Februari 2027, 10.00 WIB',
    },
    {
      key: 'lokasi_acara',
      label: 'Lokasi atau tautan acara *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: Gedung Serbaguna Melati, Bandung — atau tautan Google Maps',
    },
    {
      key: 'teks_undangan',
      label: 'Teks/detail tambahan pada undangan',
      type: 'textarea',
      required: false,
      placeholder: 'Contoh: susunan acara, dress code, ucapan terima kasih',
      fullWidth: true,
    },
    {
      key: 'tautan_foto',
      label: 'Tautan foto/referensi yang sudah ada',
      type: 'text',
      required: false,
      placeholder: 'https://… (unggah berkas dilakukan setelah tim menghubungi Anda)',
      fullWidth: true,
    },
  ]

  if (details?.fulfillmentType === 'cetak' || details?.fulfillmentType === 'digital-dan-cetak') {
    fields.push(
      {
        key: 'bahan_ukuran_cetak',
        label: 'Bahan & ukuran cetak *',
        type: 'text',
        required: true,
        placeholder: 'Contoh: Art carton 260gsm, A5',
      },
      {
        key: 'jumlah_cetak',
        label: 'Jumlah cetak *',
        type: 'number',
        required: true,
        placeholder: 'Contoh: 300',
      },
      {
        key: 'alamat_pengiriman',
        label: 'Alamat pengiriman *',
        type: 'textarea',
        required: true,
        placeholder: 'Nama penerima, jalan, kelurahan/kecamatan, kota, kode pos, nomor HP aktif',
        fullWidth: true,
      },
    )
  }

  return fields
}

/**
 * Field intake khusus kategori Website (mode order). Hanya status domain
 * yang ditanyakan — tidak pernah kredensial domain/hosting/email/akun.
 */
export function getWebsiteOrderFields(): InquiryCategoryField[] {
  return [
    {
      key: 'nama_usaha',
      label: 'Nama usaha/brand *',
      type: 'text',
      required: true,
      placeholder: 'Contoh: Kopi Senja',
    },
    {
      key: 'tujuan_website',
      label: 'Tujuan website *',
      type: 'textarea',
      required: true,
      placeholder: 'Contoh: company profile untuk menarik calon klien jasa konstruksi',
      fullWidth: true,
    },
    {
      key: 'jenis_website',
      label: 'Jenis website *',
      type: 'select',
      required: true,
      options: Object.values(WEBSITE_TYPE_LABELS),
    },
    {
      key: 'halaman_fitur',
      label: 'Halaman/fitur dalam paket yang Anda butuhkan',
      type: 'text',
      required: false,
      placeholder: 'Contoh: Beranda, Layanan, Galeri, Kontak/WhatsApp',
    },
    {
      key: 'kesiapan_materi',
      label: 'Kesiapan teks/gambar/logo *',
      type: 'select',
      required: true,
      options: ['Sudah lengkap', 'Sebagian sudah ada', 'Belum — perlu bantuan'],
    },
    {
      key: 'status_domain',
      label: 'Status domain *',
      type: 'select',
      required: true,
      options: ['Sudah punya domain', 'Belum punya domain', 'Tidak tahu — minta dibantu dicek'],
    },
  ]
}
