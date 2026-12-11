# Project Brief — Digital Toolbox

**Status:** Difinalisasi pada Phase 2 (2026-12-11) berdasarkan `AUDIT_REPORT.md` dan keputusan pemilik proyek (`DECISION_LOG.md`). Bagian yang masih OPEN ditandai eksplisit.
**Produk:** Digital Toolbox  
**Tujuan:** Platform untuk menawarkan, menjual, dan mengelola produk/solusi digital untuk individu, UMKM, dan perusahaan kecil-menengah.

## 1. Visi
Membangun satu platform yang memudahkan pelanggan menemukan solusi digital sesuai kebutuhan bisnisnya, melakukan pemesanan, memperoleh akses/hasil layanan, dan mengelola hubungan dengan penyedia.

## 2. Konsep produk awal
Digital Toolbox diposisikan sebagai katalog dan platform pengelolaan produk digital. Jenis penawaran dapat mencakup:
- Aplikasi bisnis berbasis web atau SaaS.
- Sistem operasional untuk sektor tertentu.
- Template, dokumen, formulir, dan perangkat kerja digital.
- Jasa implementasi, konfigurasi, pelatihan, dan dukungan.

Daftar produk dan sektor industri final akan ditentukan melalui validasi bisnis. Jangan mengunci katalog ke satu industri saja.

## 3. Pengguna utama
- Pengunjung: melihat katalog, detail produk, harga/paket, dan informasi.
- Pelanggan: membuat akun, mengirim permintaan/pesanan, melihat status dan riwayat.
- Admin: mengelola katalog, kategori, konten, pelanggan, permintaan, dan konfigurasi.
- Operator/support: menangani permintaan pelanggan sesuai hak akses.

## 4. Sasaran MVP
1. Website publik yang responsif.
2. Katalog produk digital dan kategori.
3. Halaman detail produk, fitur, manfaat, paket/harga, dan CTA.
4. Form permintaan demo/konsultasi/pemesanan.
5. Admin panel untuk mengelola produk, kategori, konten, dan permintaan.
6. Autentikasi dan hak akses dasar bila diperlukan oleh alur MVP.
7. Database persisten dan validasi server-side.
8. Deployment frontend statis dan backend terkelola dengan biaya awal serendah mungkin.

## 5. Bukan target MVP
- Marketplace multi-vendor.
- Sistem pembayaran kompleks atau split payment.
- Aplikasi mobile native.
- Multi-tenant SaaS dengan billing otomatis penuh.
- Integrasi ERP/akuntansi pihak ketiga.
- AI agent otonom.
- Otomasi WhatsApp/API pihak ketiga sebelum kebutuhan dan akses disetujui.

## 6. Prinsip produk
- Mobile-first, sederhana, cepat, dan mudah dipahami.
- Produk harus memiliki deskripsi, batasan, harga/paket, dan cara memperoleh layanan yang jelas.
- Tidak menampilkan testimoni, angka pengguna, sertifikasi, atau klaim yang belum terbukti.
- Status pesanan harus dapat ditelusuri.
- Data pelanggan hanya dikumpulkan sesuai kebutuhan.
- Fitur premium/integrasi berbayar harus memiliki estimasi biaya dan persetujuan.

## 7. Asumsi yang sudah dikunci dan yang masih perlu dikunci

Sudah dikunci (Phase 2, 2026-12-11):
- Model bisnis MVP (terkini): katalog + **order katalog langsung** dan **Request Layanan** dengan pembayaran manual penuh (D-22/D-25/D-26/D-27, terkunci 2026-12-11; **belum diimplementasikan** — lihat `ROADMAP.md`). Rumusan lama “katalog + inquiry terlebih dahulu (D-05 LOCKED)” dan “pembelian transaksional di luar MVP (D-17)” kini berstatus **SUPERSEDED**; fondasi inquiry yang sudah dibangun dipertahankan sebagai kode, bukan definisi scope.
- Backend/database: Supabase (PostgreSQL + Auth + Storage) (D-02 LOCKED). Keputusan lama API eksternal + MySQL dinyatakan SUPERSEDED (D-16).
- Hosting frontend: Cloudflare Workers Static Assets sesuai konfigurasi repo (D-03 LOCKED).

Masih perlu dikunci:
- Payment gateway online (D-06) tetap keputusan masa depan dan **bukan scope sekarang**; pembayaran aktif yang disetujui adalah transfer manual penuh + bukti wajib + verifikasi admin (D-27) pada Tahap 4 `ROADMAP.md`. Pajak dan detail wilayah operasi tetap perlu dikunci sebelum transaksi dibuka.
- Kebutuhan multi-currency di luar IDR (D-09 OPEN).
- Peran dan jumlah admin/operator, serta apakah MVP membutuhkan akun customer sejak awal (D-08 OPEN — diputus di Phase 3 Security Matrix).
- Apakah produk digital di-host oleh Digital Toolbox atau diserahkan ke pelanggan (kebutuhan storage final mengikuti D-11 saat implementasi inquiry/file dimulai).

## 8. Status implementasi hasil audit (2026-12-11)

- Frontend existing (React + Vite + TypeScript) dipertahankan (D-01 LOCKED). Storefront katalog demo dan admin demo (MSW) berfungsi sebagai prototipe development yang berlabel DEMO — bukan produksi (D-18).
- Belum ada backend/database/auth/storage nyata; inquiry workflow (sasaran MVP §4 butir 4–5) belum terimplementasi. Rincian dan gap: `AUDIT_REPORT.md` §6, §7, §13.
- Dependensi dan konfigurasi aktual (termasuk penyimpangan dari usulan awal) dicatat di `ARCHITECTURE.md` §8.
