# DECISION_LOG — Digital Toolbox (Fase 0)

> **ARSIP HISTORIS (Phase 2, 2026-12-11):** File ini adalah log kerja Fase 0 dan dipertahankan sebagai riwayat. Keputusan kanonik kini berada di `docs/DECISION_LOG.md`. Khususnya A-01/A-02 (API eksternal + MySQL) **SUPERSEDED** oleh D-02 Supabase; A-03 s.d. A-07 terpetakan pada D-11/D-13/D-18/D-19. Jangan jadikan file ini acuan aktif apabila bertentangan dengan `docs/`.

## Tujuan

Catat semua keputusan arsitektur, teknis, dan operasional yang dibuat selama Fase 0 (Audit dan Kontrak) serta keputusan yang masih menunggu persetujuan pemilik proyek. File ini diperbarui seiring berkembangnya proyek sesuai `docs/ROADMAP_IMPLEMENTASI_DIGITAL_TOOLBOX.md`.

---

## Keputusan Arsitektur yang Ditetapkan (Fase 0)

| # | Keputusan | Sumber | Status | Bukti |
|---|---------|--------|--------|-------|
| A-01 | Backend: gunakan API eksternal yang sudah tersedia; Worker sebagai proxy/BFF hanya jika diperlukan untuk koneksi, cookie, atau CORS. Jangan membuat backend toko duplikat di Worker. | Keputusan pengguna | Diterapkan | Tidak ada backend duplikat di `worker/index.ts` |
| A-02 | Database: gunakan MySQL eksternal melalui API backend. Pertahankan schema dan migrasi saat ini. Jangan membuat database baru atau menjalankan migrasi sebelum audit dan persetujuan. | Keputusan pengguna | Diterapkan | Tidak ada schema/migrasi di repo |
| A-03 | Storage: gunakan storage yang sudah terhubung ke Product File Management Fase 10. Jangan memindahkan file atau menambah R2 sebelum implementasi endpoint dan penyimpanan saat ini diverifikasi. Jika belum ada storage, laporkan sebagai blocker dan ajukan opsi terpisah. | Keputusan pengguna | Diterapkan | Tidak ada binding R2/KV di `wrangler.jsonc` |
| A-04 | Autentikasi: gunakan session cookie yang sudah dibuat untuk admin; gunakan pola yang sama untuk pelanggan bila backend mendukung. Pastikan konfigurasi cookie sesuai domain dan HTTPS, dengan HttpOnly, Secure di production, SameSite, serta perlindungan CSRF yang sesuai. Jangan simpan token autentikasi di localStorage. Panduan OWASP. | Keputusan pengguna | Diterapkan | Tidak ada implementasi auth di repo |
| A-05 | Secret: simpan di secret manager milik host backend yang sudah digunakan. Secret Cloudflare hanya untuk Worker jika Worker memang memerlukannya. Pemilik proyek mengelola dan merotasi nilainya; Cline hanya boleh mencatat nama variabel, tidak membaca atau menampilkan nilainya. Di frontend hanya boleh ada konfigurasi publik. | Keputusan pengguna | Diterapkan | Tidak ada secret di repo |
| A-06 | Framework uji: gunakan Vitest untuk unit/component test dan Playwright untuk alur end-to-end penting, termasuk belanja pelanggan dan verifikasi admin. Vitest terintegrasi dengan Vite; Playwright menyediakan pengujian end-to-end lintas browser. | Keputusan pengguna | Diterapkan | Tidak ada framework uji di `package.json` |
| A-07 | State: gunakan TanStack Query (React Query) untuk data dari API. Gunakan state React untuk state UI sementara; jangan menambah Zustand dulu. Keranjang sebaiknya memakai API sebagai sumber data utama bila backend menyediakan endpointnya. | Keputusan pengguna | Diterapkan | Tidak ada state management library di `package.json` |

---

## Keputusan yang Sudah Dibuat Sebelumnya (Fase 0)

| # | Keputusan | Alasan | Bukti | Status |
|---|---------|--------|-------|--------|
| D-01 | Frontend tetap menggunakan React + Vite + TypeScript | Sudah ada dalam repo, build dan linter lulus | `package.json`, `vite.config.ts`, hasil `npm run build` | Tetap |
| D-03 | Tidak mengubah `worker/index.ts` selama Fase 0 | Instruksi pengguna: jangan mengubah kode aplikasi, schema, atau database | `worker/index.ts` (masih stub) | Tetap |
| D-06 | Tidak menjalankan migrasi atau perubahan schema database | Tidak ada schema/migrasi dalam repo; instruksi: jangan menjalankan migrasi produksi tanpa rencana rollback | Tidak ada file migrasi | Tetap |
| D-07 | Tidak menjalankan `wrangler deploy` | Instruksi pengguna: jangan deploy | Tidak ada deploy yang dijalankan | Tetap |

---

## Keputusan yang Menunggu Persetujuan Pemilik Proyek

| # | Keputusan yang Perlu Diambil | Detail | Prioritas |
|---|---------------------------|--------|-----------|
| P-01 | URL API eksternal dan kredensial koneksi | Berikan `VITE_API_BASE_URL` dan detail koneksi backend eksternal | Tinggi |
| P-02 | Akses backend eksternal | Konfirmasi apakah backend API dan MySQL eksternal dapat diakses. Jika tidak, ini tetap menjadi blocker untuk Fase 1+. | Tinggi |
| P-03 | Dokumentasi kontrak endpoint | Berikan OpenAPI/Swagger atau dokumentasi endpoint untuk katalog, produk, order, auth, pembayaran, dan upload | Tinggi |
| P-04 | Schema MySQL | Berikan schema database yang digunakan backend agar dapat divalidasi dan disesuaikan | Tinggi |
| P-05 | Implementasi session cookie | Konfirmasi implementasi session cookie yang sudah ada untuk admin, agar pola yang sama dapat diterapkan untuk pelanggan | Tinggi |
| P-06 | Storage Fase 10 | Konfirmasi lokasi dan kredensial storage yang terhubung ke Product File Management Fase 10 | Tinggi |
| P-07 | Secret manager | Konfirmasi lokasi secret manager host backend dan siapa yang mengelola rotasi nilainya | Tinggi |

---

## Catatan Tambahan

- Tidak ada keputusan yang melibatkan perubahan pada schema database, karena tidak ada schema yang ada.
- Tidak ada keputusan yang melibatkan deploy ke production.
- Tidak ada nilai secret yang dibaca atau ditampilkan dalam dokumen ini; hanya nama variabel yang dicatat.
- Semua keputusan di atas berdasarkan bukti file dalam repo dan output command aktual, bukan asumsi.