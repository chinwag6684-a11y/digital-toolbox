/**
 * Konfigurasi alur pembayaran pelanggan (D-36).
 * Digunakan oleh frontend (langkah ringkasan & konfirmasi)
 * dan backend (verifikasi bukti pembayaran, instruksi pembayaran).
 */

export type PaymentMethod = 'dana' | 'ovo' | 'qris'

export interface PaymentInstructionConfig {
  method: PaymentMethod
  label: string
  icon: string
  accountLabel: string
  accountDetail: string
  instructions: string[]
  steps: PaymentStep[]
  minAmount: number
  isActive: boolean
}

export interface PaymentStep {
  step: number
  title: string
  description: string
}

export interface CustomerPaymentFlow {
  orderCode: string
  paymentMethod: PaymentMethod
  totalAmount: number
  currency: string
  paymentUrl: string
  steps: PaymentStep[]
  instruction: PaymentInstructionConfig
  status: 'waiting_payment' | 'proof_submitted' | 'verified' | 'rejected' | 'paid'
}

/** Label tampilan metode. Detail rekening hanya boleh berasal dari backend yang dikonfigurasi admin. */
export const PAYMENT_INSTRUCTIONS: Record<PaymentMethod, PaymentInstructionConfig> = {
  dana: {
    method: 'dana',
    label: 'DANA',
    icon: '🟦',
    accountLabel: 'DANA',
    accountDetail: '',
    instructions: [],
    steps: [
      { step: 1, title: 'Buka DANA', description: 'Buka aplikasi DANA dan pilih Transfer/Bayar' },
      { step: 2, title: 'Ikuti Instruksi', description: 'Gunakan detail pembayaran yang ditampilkan dari sistem.' },
      { step: 3, title: 'Masukkan Nominal', description: 'Sesuaikan dengan total pesanan Anda' },
      { step: 4, title: 'Simpan Bukti', description: 'Ambil screenshot konfirmasi transfer' },
      { step: 5, title: 'Upload Bukti', description: 'Unggah bukti transfer di halaman pesanan' },
    ],
    minAmount: 10000,
    isActive: false,
  },
  ovo: {
    method: 'ovo',
    label: 'OVO',
    icon: '🟥',
    accountLabel: 'OVO',
    accountDetail: '',
    instructions: [],
    steps: [
      { step: 1, title: 'Buka OVO', description: 'Buka aplikasi OVO dan pilih Transfer/Bayar' },
      { step: 2, title: 'Ikuti Instruksi', description: 'Gunakan detail pembayaran yang ditampilkan dari sistem.' },
      { step: 3, title: 'Masukkan Nominal', description: 'Sesuaikan dengan total pesanan Anda' },
      { step: 4, title: 'Simpan Bukti', description: 'Ambil screenshot konfirmasi transfer' },
      { step: 5, title: 'Upload Bukti', description: 'Unggah bukti transfer di halaman pesanan' },
    ],
    minAmount: 10000,
    isActive: false,
  },
  qris: {
    method: 'qris',
    label: 'QRIS',
    icon: '📱',
    accountLabel: 'QRIS',
    accountDetail: '',
    instructions: [],
    steps: [
      { step: 1, title: 'Scan QRIS', description: 'Buka e-wallet dan pilih Scan QRIS' },
      { step: 2, title: 'Masukkan Nominal', description: 'Sesuaikan dengan total pesanan Anda' },
      { step: 3, title: 'Selesaikan Bayar', description: 'Konfirmasi pembayaran di aplikasi' },
      { step: 4, title: 'Simpan Bukti', description: 'Ambil screenshot bukti transaksi' },
      { step: 5, title: 'Upload Bukti', description: 'Unggah bukti transfer di halaman pesanan' },
    ],
    minAmount: 5000,
    isActive: false,
  },
}

/** Alur pembayaran pelanggan yang digunakan frontend dan backend. */
export const CUSTOMER_PAYMENT_FLOW_STEPS: PaymentStep[] = [
  { step: 1, title: 'Pesan Dibuat', description: 'Pesanan Anda telah dibuat dan menunggu pembayaran.' },
  { step: 2, title: 'Lakukan Pembayaran', description: 'Transfer sesuai metode dan instruksi yang dipilih.' },
  { step: 3, title: 'Upload Bukti', description: 'Unggah screenshot/bukti transfer melalui halaman pesanan.' },
  { step: 4, title: 'Verifikasi Admin', description: 'Tim DigitalBox memverifikasi bukti pembayaran Anda.' },
  { step: 5, title: 'Pesanan Diproses', description: 'Setelah diverifikasi, pesanan segera diproses tim kami.' },
]

export function getPaymentInstruction(method: PaymentMethod): PaymentInstructionConfig {
  return PAYMENT_INSTRUCTIONS[method] ?? PAYMENT_INSTRUCTIONS.qris
}

export function getPaymentLabel(method: PaymentMethod): string {
  return PAYMENT_INSTRUCTIONS[method]?.label ?? method
}

export function getPaymentFlow(orderCode: string, paymentMethod: PaymentMethod, totalAmount: number): CustomerPaymentFlow {
  return {
    orderCode,
    paymentMethod,
    totalAmount,
    currency: 'IDR',
    paymentUrl: `/order/${orderCode}/payment`,
    steps: CUSTOMER_PAYMENT_FLOW_STEPS,
    instruction: getPaymentInstruction(paymentMethod),
    status: 'waiting_payment',
  }
}
