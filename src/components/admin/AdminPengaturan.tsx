import { Link } from 'react-router-dom'
import { AdminPaymentInstructions } from './AdminPaymentInstructions'

/**
 * Menu Pengaturan admin: konfigurasi toko yang bukan pekerjaan order
 * harian. Saat ini berisi panduan pembayaran; pengaturan lain
 * ditambahkan ke halaman ini bila memang dibutuhkan.
 */
export function AdminPengaturan() {
  return (
    <div>
      <h1 className="admin-title">Pengaturan</h1>
      <p className="admin-subtitle">
        Konfigurasi toko dipusatkan di sini agar halaman{' '}
        <Link to="/admin/orderan">Orderan</Link> hanya berisi pekerjaan order pelanggan.
      </p>
      <AdminPaymentInstructions />
    </div>
  )
}
