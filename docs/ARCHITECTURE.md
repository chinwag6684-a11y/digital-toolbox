# Architecture — Digital Toolbox

**Status:** Proposed baseline; perlu diverifikasi terhadap repository saat ini.

## 1. Prinsip
- Frontend dibangun sebagai aplikasi web statis agar dapat di-host pada layanan static hosting.
- Backend/database menggunakan layanan terkelola agar tidak memerlukan VPS atau instalasi Laravel.
- Arsitektur dibuat sederhana untuk MVP, tetapi tidak menaruh business secret di browser.
- Integrasi eksternal berada di service/backend layer, bukan tersebar di komponen UI.

## 2. Stack yang diusulkan
| Lapisan | Pilihan awal | Catatan |
|---|---|---|
| Frontend | React + Vite + TypeScript | Cocok untuk static build |
| UI | Tailwind CSS atau sistem styling yang sudah ada | Jangan migrasi tanpa alasan |
| Database | Supabase PostgreSQL | Relasional, managed |
| Auth | Supabase Auth | Gunakan bila akun pelanggan/admin dibutuhkan |
| File storage | Supabase Storage | Private bucket untuk dokumen pelanggan |
| Server logic | Supabase Edge Functions / database functions | Secret dan validasi sensitif di server |
| Hosting frontend | Cloudflare Pages | Domain gratis berupa subdomain platform |
| Repository | GitHub | Source control dan deployment pipeline |
| Coding agent | CodeGeeX | Mengikuti `AGENT_INSTRUCTIONS.md` |

Stack ini adalah usulan awal. Audit package dan source code yang sudah ada sebelum mengganti teknologi.

## 3. Diagram alur
Browser → Static frontend hosting → Supabase Auth/API → PostgreSQL/Storage  
Browser → Edge Function (aksi sensitif/integrasi) → layanan pihak ketiga

## 4. Batas keamanan
- `SUPABASE_URL` dan anon/publishable key boleh digunakan di frontend sesuai panduan platform, dengan RLS aktif.
- `service_role` key, payment secret, SMTP secret, webhook secret, dan token privat hanya di server/secret manager.
- Jangan pernah mengandalkan penyembunyian tombol sebagai otorisasi.
- Setiap tabel yang dapat diakses dari client harus memiliki RLS policy yang diuji.
- Operasi admin harus memverifikasi role di sisi server/database.

## 5. Struktur repository yang disarankan
```text
digital-toolbox/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── layouts/
│   ├── pages/
│   ├── modules/
│   │   ├── catalog/
│   │   ├── inquiries/
│   │   ├── customers/
│   │   └── admin/
│   ├── services/
│   ├── hooks/
│   ├── types/
│   └── utils/
├── supabase/
│   ├── migrations/
│   ├── functions/
│   └── seed.sql
├── docs/
├── tests/
├── .env.example
├── package.json
└── vite.config.ts
```
Struktur aktual boleh berbeda bila repository sudah memiliki pola yang sehat.

## 6. Deployment target
- Frontend: build menjadi `dist/`, lalu deploy ke Cloudflare Pages.
- Backend: Supabase managed services.
- Domain awal: subdomain gratis penyedia hosting.
- Domain kustom dapat ditambahkan kemudian.
- Periksa batas free tier, kebijakan penggunaan, jeda proyek tidak aktif, kuota, dan kebutuhan backup sebelum menerima pelanggan produksi.

## 7. Hal yang tidak boleh diasumsikan
- Hosting gratis berarti kapasitas tanpa batas.
- Static hosting dapat menjalankan backend server tradisional.
- Semua proses aman bila dilakukan langsung dari browser.
- Free tier menjamin SLA, backup otomatis, atau layanan tanpa jeda.
