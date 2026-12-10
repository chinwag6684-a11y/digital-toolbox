# Architecture — Digital Toolbox

**Status:** Difinalisasi pada Phase 2 (2026-12-11). Keputusan stack mengikuti `DECISION_LOG.md`; kondisi aktual repo mengikuti `AUDIT_REPORT.md`.

## 1. Prinsip
- Frontend dibangun sebagai aplikasi web statis agar dapat di-host pada layanan static hosting.
- Backend/database menggunakan layanan terkelola agar tidak memerlukan VPS atau instalasi Laravel.
- Arsitektur dibuat sederhana untuk MVP, tetapi tidak menaruh business secret di browser.
- Integrasi eksternal berada di service/backend layer, bukan tersebar di komponen UI.

## 2. Stack yang ditetapkan
| Lapisan | Pilihan | Status | Catatan |
|---|---|---|---|
| Frontend | React + Vite + TypeScript (repo existing) | LOCKED (D-01) | Terverifikasi audit: React 19.3, Vite 8.4 |
| UI/styling | CSS per komponen + CSS variables (sistem existing) | Dipertahankan | Tailwind terpasang tetapi tidak digunakan; jangan migrasi styling tanpa persetujuan terpisah |
| Database | Supabase PostgreSQL | LOCKED (D-02) | Belum disetup — pekerjaan Fase 1 (DT-004) |
| Auth | Supabase Auth | LOCKED (D-02) | RLS + role check di server/database (§4) |
| File storage | Supabase Storage, bucket private | LOCKED (D-11) | |
| Server logic | Supabase Edge Functions / database functions bila diperlukan | PROPOSED | Hanya bila kebutuhan inquiry/validasi server membutuhkannya |
| Hosting frontend | Cloudflare Workers Static Assets | LOCKED (D-03) | Sesuai `wrangler.jsonc` aktual — bukan Pages terpisah |
| Repository | GitHub | LOCKED (D-04) | |
| Coding agent | CodeGeeX / coding agent lain | — | Mengikuti `AGENT_INSTRUCTIONS.md` |

Stack ini adalah hasil finalisasi Phase 2. Perubahan stack setelah ini memerlukan pembaruan `DECISION_LOG.md` (D-16 menjadi preseden konflik yang diselesaikan).

## 3. Diagram alur
Browser → Static frontend hosting → Supabase Auth/API → PostgreSQL/Storage  
Browser → Edge Function (aksi sensitif/integrasi) → layanan pihak ketiga

## 4. Batas keamanan
- `SUPABASE_URL` dan anon/publishable key boleh digunakan di frontend sesuai panduan platform, dengan RLS aktif.
- `service_role` key, payment secret, SMTP secret, webhook secret, dan token privat hanya di server/secret manager.
- Jangan pernah mengandalkan penyembunyian tombol sebagai otorisasi.
- Setiap tabel yang dapat diakses dari client harus memiliki RLS policy yang diuji.
- Operasi admin harus memverifikasi role di sisi server/database.

## 5. Struktur repository

Struktur aktual hasil audit (Phase 1) berbentuk komponen datar per fitur dan dipertahankan:

```text
digital-toolbox/
├── public/                 favicon, mockServiceWorker.js (dev)
├── src/
│   ├── components/         Publik (ProductCard/Grid/Detail, CategoryFilter,
│   │                       ErrorBoundary, Skeleton, ApiStatusIndicator)
│   │   └── admin/          AdminAuth, AdminLogin, AdminLayout,
│   │                       AdminDashboard, AdminProducts (DEMO MSW)
│   ├── data/products.ts    Data demo katalog (interim, D-18)
│   ├── lib/
│   │   ├── api/            client.ts, hooks.ts, provider.tsx, queryClient.ts
│   │   ├── demoAdmin.ts    Kredensial demo (interim, D-18)
│   │   └── env.ts          Validasi environment
│   ├── mocks/              Handler MSW katalog & admin (development saja)
│   ├── App.tsx             Router publik + admin
│   └── main.tsx            Bootstrap aplikasi
├── worker/index.ts         Stub Cloudflare (bukan backend aplikasi)
├── docs/                   Dokumentasi proyek (folder ini)
├── e2e/                    Pengujian Playwright
├── supabase/               BELUM ADA — dibuat pada implementasi Fase 1:
│   ├── migrations/         Migration SQL Supabase (setelah Phase 3)
│   ├── functions/          Edge Functions bila diperlukan (PROPOSED)
│   └── seed.sql
├── .env.example            BELUM ADA — dibuat pada DT-003
├── package.json
└── vite.config.ts / wrangler.jsonc
```

Struktur aktual di atas adalah pola yang sehat untuk skala saat ini dan tidak perlu dirombak. Folder `supabase/` ditambahkan saat setup backend dimulai; pemisahan `pages/`/`layouts/`/`modules/` yang semula disarankan tidak diadopsi karena kode existing sudah terstruktur per komponen.

## 6. Deployment target
- Frontend: build menjadi `dist/` (`npm run build`), lalu deploy sebagai Cloudflare Workers Static Assets melalui `wrangler deploy` (script `deploy` sudah ada di `package.json`) dengan `assets.not_found_handling = "single-page-application"` dan `run_worker_first = ["/api/*"]` seperti `wrangler.jsonc` aktual.
- Backend: Supabase managed services (D-02) — belum disetup.
- Domain awal: subdomain platform; domain kustom dapat ditambahkan kemudian.
- Periksa batas free tier, kebijakan penggunaan, jeda proyek tidak aktif, kuota, dan kebutuhan backup sebelum menerima pelanggan produksi.
- Build yang dideploy **tidak boleh** memuat halaman demo admin apa adanya (§8, AUDIT_REPORT S-1).

## 7. Hal yang tidak boleh diasumsikan
- Hosting gratis berarti kapasitas tanpa batas.
- Static hosting dapat menjalankan backend server tradisional.
- Semua proses aman bila dilakukan langsung dari browser.
- Free tier menjamin SLA, backup otomatis, atau layanan tanpa jeda.

## 8. Kondisi aktual hasil audit (Phase 1–2, 2026-12-11)

Keadaan repo saat finalisasi: frontend berfungsi sebagai **prototipe demo** (data statis `src/data/products.ts` + MSW untuk admin), API layer katalog/admin terhubung ke handler MSW di development, dan `worker/index.ts` masih stub template. Belum ada Supabase, database, auth nyata, atau storage. Rincian fitur berfungsi vs belum selesai, risiko keamanan (termasuk kredensial demo yang ikut ke bundle produksi), dan daftar gap: `AUDIT_REPORT.md`. Keadaan demo ini adalah interim (D-18) dan tidak mengubah arsitektur target pada dokumen ini.
