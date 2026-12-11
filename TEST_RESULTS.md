# TEST_RESULTS — Digital Toolbox

## Ringkasan Testing Framework

Setup testing framework sesuai keputusan A-06 (Vitest + Playwright) dan state management A-07 (TanStack Query).

## Framework & Tools

| Tool | Versi | Tujuan |
|------|-------|--------|
| Vitest | 5.1.2 | Unit & component testing |
| @testing-library/react | 16.3.3 | Component rendering & interaction |
| @testing-library/jest-dom | 8.0.0 | Custom matchers untuk DOM |
| @testing-library/user-event | 14.6.14 | Simulasi interaksi user |
| Playwright | 1.65.2 | End-to-end testing cross-browser |
| MSW | 3.0.10 | API mocking untuk development & test |
| TanStack Query | 5.108.7 | Server state management |
| jsdom | 31.0.1 | DOM environment untuk Vitest |

## Konfigurasi

### Vitest (`vitest.config.ts`)
- Environment: jsdom
- Setup file: `src/test/setup.ts`
- Coverage: v8 provider (text, json, html)
- Include: `src/**/*.{test,spec}.{ts,tsx}`

### Playwright (`playwright.config.ts`)
- Test dir: `e2e/`
- Browsers: Chromium, Firefox, WebKit, Mobile Chrome, Mobile Safari
- Web server: `npm run dev -- --bypass-lock --host` (port 5174)
- Reuse existing server di lokal, fresh di CI

### MSW Handlers (`src/mocks/handlers/catalog.ts`)
- `GET /api/v1/categories` — daftar kategori dengan count produk
- `GET /api/v1/products` — produk dengan filter kategori, search, pagination
- `GET /api/v1/products/:id` — detail produk
- `GET /api/v1/categories/:id/products` — produk per kategori

## API Layer (`src/lib/api/`)

| File | Isi |
|------|-----|
| `client.ts` | Fetch wrapper + endpoint definitions (catalog, auth, order, download) |
| `hooks.ts` | TanStack Query hooks untuk semua endpoint |
| `provider.tsx` | QueryClientProvider + ReactQueryDevtools |

## CI/CD Pipeline (`.github/workflows/ci.yml`)

| Job | Depends On | Deskripsi |
|-----|------------|-----------|
| `lint-and-typecheck` | - | `oxlint` + `tsc --noEmit` |
| `unit-tests` | - | `vitest run --coverage` |
| `build` | lint-and-typecheck, unit-tests | `npm run build` |
| `e2e-tests` | build | Playwright cross-browser |
| `check-all` | all above | Gate final |

## Test Coverage Targets

| Kategori | Target | Status |
|----------|--------|--------|
| Unit: utils, hooks, components | ≥ 80% | ⏳ Pending |
| Integration: API hooks + MSW | ≥ 70% | ⏳ Pending |
| E2E: critical user flows | 5 scenarios | ✅ Defined |

## Critical User Flows (E2E)

1. **Homepage load** → hero, nav, search visible
2. **Catalog browse** → category filter, search, pagination
3. **Product detail** → tabs, DEMO badge, related products
4. **Responsive** → 390px, 768px, 1280px viewports
5. **Empty state** → category tanpa produk

## Commands

```bash
# Unit tests
npm run test           # run once
npm run test:watch     # watch mode
npm run test:ui        # Vitest UI
npm run test:coverage  # with coverage report

# E2E tests
npm run e2e:install    # install browsers (first time)
npm run e2e            # run headless
npm run e2e:ui         # Playwright UI

# CI simulation
npm run ci             # lint + test + build
```

## Blocker Testing Saat Ini

| Blocker | Dampak | Solusi |
|---------|--------|--------|
| Backend API tidak tersedia | Integration test tidak bisa test against real API | Gunakan MSW handlers untuk development |
| Tidak ada schema database | Tidak bisa test database layer | Tunggu backend ready |
| Session cookie belum diimplementasikan | Auth flow test pending | Setup setelah backend ready |

## Next Steps (Sesuai Roadmap)

1. ✅ **Fase 0**: Audit & kontrak selesai
2. ✅ **Fase 1 UI**: Storefront & katalog responsif selesai
3. ✅ **Testing setup**: Vitest + Playwright + MSW + TanStack Query
4. ⏳ **Fase 1 API**: Integrasi ke backend real (butuh `VITE_API_BASE_URL` & kontrak)
5. ⏳ **Fase 2**: Auth pelanggan & keranjang
6. ⏳ **Fase 3**: Checkout & pembayaran transfer
7. ⏳ **Fase 4**: Admin dashboard
8. ⏳ **Fase 5**: Pesanan, file, delivery
9. ⏳ **Fase 6**: Pengujian lengkap, staging, rilis

## Catatan

- Semua produk ditandai `isDemo: true` — bukan transaksi nyata
- MSW aktif hanya di `import.meta.env.DEV` (development)
- Coverage report di `coverage/` (di-ignore git)
- Playwright traces di `playwright-report/` (di-ignore git)

## Hasil Verifikasi 2026-12-11 — Fase 4 Admin Dasar (DEMO)

| Pemeriksaan | Hasil |
|---|---|
| `npm run lint` | ✅ bersih |
| `npm run test` | ✅ 2 file, 13/13 test lulus |
| `npm run build` | ✅ lulus; tanpa chunk MSW di produksi; aset absolut `/assets/index-*.js` |
| Browser desktop (Playwright, 1280px) | ✅ home 22 kartu; login demo → dashboard; toggle produk pertama → badge `Nonaktif · DEMO`; katalog 22 kartu; halaman 404 tampil; tanpa overflow horizontal |
| Browser mobile (390px) | ✅ `/`, `/katalog`, `/admin/login` tanpa overflow horizontal |
| Console/page error selama verifikasi | ✅ tidak ada |

Catatan verifikasi:

- Sesi admin demo hanya di memori: navigasi langsung (`page.goto('/admin/produk')`) = reload penuh = sesi hilang = redirect ke `/admin/login`. Toggle harus dilakukan dalam satu sesi SPA (klik menu) — sesuai desain keputusan A-04.
- Toggle nonaktif tidak persisten: setelah reload penuh, katalog kembali menampilkan 22 produk demo (store MSW reset). Ini keterbatasan mode DEMO, bukan bug.
- Screenshot verifikasi tersimpan di folder temp (`verify-desktop.png`, `verify-mobile.png`, `verify-admin-dashboard.png`, `verify-admin-products.png`); script verifikasi sementara sudah dihapus.

## Hasil Verifikasi 2026-12-11 — Phase 5 Batch 1 (IMP-01/02/06/07-parsial/10)

| Pemeriksaan | Hasil |
|---|---|
| `npm run lint` | ✅ bersih |
| `npm run test` | ✅ 2 file, 13/13 test lulus (termasuk `env.test.ts` dengan variabel Supabase) |
| `npm run build` | ✅ lulus; bundle produksi satu chunk klien (353–361 kB, gzip ±112 kB) |
| Pemindaian bundle produksi | ✅ Tidak ada string kredensial demo (`admin@demo…`, `admin-demo`, `demo-session`) di `dist/` — rute demo admin hanya terdaftar di development (TC-19 untuk sisi bundle) |
| `npx playwright test --project=chromium` | ✅ **21/21 lulus** (sebelumnya 10/17): termasuk pencarian hero `?search=`, CTA konsultasi ke form, submit inquiry demo menampilkan reference code `INQ-…`, dan pesan validasi form |

**Belum terverifikasi (menunggu project Supabase):** penerapan migration `supabase/migrations/0001–0004`, deploy Edge Function `create-inquiry`, uji RLS (TC-15..TC-18, TC-30), katalog/admin berbasis Supabase (IMP-05/08/09), staging (IMP-11). Kode migration dan Edge Function sudah ditulis mengikuti `DATABASE_SPECIFICATION.md`/`API_CONTRACT.md`, tetapi tidak diklaim berfungsi sebelum diterapkan dan diuji pada project nyata.

## Hasil Verifikasi 2026-12-11 — Phase 5 Batch 2 (IMP-03/04/05/07/08-parsial)

| Pemeriksaan | Hasil aktual |
|---|---|
| `npm run lint` | ✅ bersih (`oxlint`, tanpa temuan) |
| `npm run test` | ✅ **3 file, 20/20 test lulus** (tambahan `src/lib/catalog/catalog.test.ts`: slug unik, lookup slug, label harga `custom_quote`, filter demo, mapping baris Supabase) |
| `npm run build` | ✅ lulus; chunk admin terpisah (`AdminLogin` 2,12 kB, `AdminLayout` 1,46 kB, `AdminDashboard` 2,93 kB, `AdminProducts` 3,52 kB); client Supabase di chunk lazy `client-*.js` |
| Pemindaian bundle produksi (TC-19) | ✅ `rg "admin@demo|DEMO_ADMIN_CREDENTIALS|demo-session|admin-demo\.local" dist/client/assets/*.js` → tanpa hasil. Nama kelas CSS `admin-demo-banner` tetap ada (bukan kredensial). Build produksi menetapkan `DemoCredentials = null` (kredensial demo tereliminasi) |
| `npx playwright test --project=chromium` | ✅ **22/22 lulus** (45,3 dtk) — termasuk detail `/produk/panduan-digital-marketing-umkm` dan state 404 untuk slug tak dikenal |

Catatan implementasi:

- Katalog memakai `src/lib/catalog/catalog.ts`: Supabase PostgREST bila `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` tersedia, fallback data demo statis bila tidak. Pencarian teks di client sesuai `API_CONTRACT.md` §2.1.
- Route berubah dari `/produk/:id` menjadi `/produk/:slug`; data demo memakai slug turunan nama, data Supabase memakai kolom `slug`.
- `custom_quote` selalu tampil "Konsultasi harga" (bukan Rp0) di katalog, detail, dan admin.
- Admin: dengan env Supabase memakai Supabase Auth + role dari `profiles` (sesi hanya di memori, tidak di localStorage); tanpa env memakai MSW demo yang hanya aktif di development.
- Migration diperkuat: trigger `set_products_published_at`, guard profil menolak perubahan `role`/`created_at` non-admin, `features` wajib array JSONB, indeks `(email, created_at)` untuk dedup.
- Edge Function: CORS allowlist melalui secret `ALLOWED_ORIGINS` (fallback localhost saat dev), dedup 5 menit menyertakan `product_id`; kontrak respons tidak berubah.

**Belum terverifikasi (tetap menunggu project Supabase + `.env`):**

- `npx supabase db push` untuk `0001–0004` dan verifikasi trigger/constraint nyata.
- Deploy `create-inquiry` + secret `ALLOWED_ORIGINS`; uji dedup/rate limit/honeypot terhadap backend nyata.
- TC-15/TC-16 (login admin & guard rute dengan Supabase Auth), TC-17/TC-18 (RLS baca non-publik & eskalasi role), TC-30 (anon baca inquiry ditolak).
- Katalog/detail/admin dengan data Supabase nyata (IMP-05/08), workflow inquiry (IMP-09), staging (IMP-11).

Prosedur langkah-demi-langkah tersedia di `docs/SUPABASE_SETUP_AND_VERIFICATION.md` (termasuk perintah SQL/curl dan ekspektasi hasil).

## Hasil Verifikasi 2026-12-11 — Phase 5 Batch 3 (visual sederhana, mobile-first, konsultasi selektif)

| Pemeriksaan | Hasil aktual |
|---|---|
| `npm run lint` | ✅ bersih (`oxlint`, tanpa temuan) |
| `npm run test` | ✅ **4 file, 23/23 test lulus** (tambahan `src/lib/datetime.test.ts` untuk format waktu WIB; `catalog.test.ts` memverifikasi konsultasi selektif) |
| `npm run build` | ✅ lulus; chunk admin tetap terpisah; client `391,10 kB` (gzip `121,19 kB`), CSS `43,14 kB` (gzip `8,24 kB`) |
| Pemindaian bundle produksi (TC-19) | ✅ `rg -l "admin@demo\|DEMO_ADMIN_CREDENTIALS\|demo-session\|admin-demo\.local" dist/client/assets` → tanpa hasil (`BUNDLE_CLEAN`) |
| `npx playwright test --project=chromium` | ✅ **27/27 lulus** (1,3 mnt) — termasuk konsultasi selektif, submit inquiry demo (kode `INQ-…` + waktu `WIB`), state 404, dan uji overflow horizontal 360/414px |

Catatan implementasi:

- `Product.requiresConsultation?` + `isConsultationProduct()` menentukan form/tombol konsultasi. Data demo: alur `analysis-consultation` dianggap konsultasi; data Supabase: hanya paket `custom_quote`. Produk berharga tetap (ebook, desain, website) tidak menampilkan form konsultasi.
- Kartu katalog disederhanakan (kategori, nama, ringkasan 2 baris, harga IDR, CTA) dengan chip "Konsultasi" hanya untuk produk terkait; meta alur/estimasi yang ramai dihapus dari kartu.
- Hero dibuat lebih ringkas (eyebrow, judul, subjudul, pencarian, tautan kategori), visual dekoratif dihapus; CTA global menjadi "Hubungi Kami" (form umum), bukan konsultasi produk.
- Mobile-first: breakpoint 1024/640/414/390, kartu horizontal `84–92px` + konten, padding/heading/tombol diperkecil; E2E memastikan tidak ada overflow horizontal di 360px/414px.
- D-10: form inquiry menampilkan waktu kirim `Asia/Jakarta` (`formatJakartaDateTime`, label `WIB`) di state sukses; timestamp internal tetap ISO/UTC.
- IMP-08 lokal: filter status produk (Semua/Published/Draft/Archived + hitungan) dan badge "Konsultasi" di daftar admin.
- `.product-category` pada detail di-scope ke `.product-info` agar tidak membocorkan gaya ke kartu katalog/admin.

**Belum terverifikasi (tetap menunggu project Supabase + `.env`):** penerapan migration `0001–0004`, deploy `create-inquiry`, uji RLS/auth/CRUD/workflow nyata (TC-15..TC-18, TC-27..TC-30), katalog/admin dengan data Supabase (IMP-05/08/09), dan staging (IMP-11).

## Hasil Verifikasi 2026-12-11 — Phase 5 Batch 4 (IMP-09 admin workflow inquiry)

| Pemeriksaan | Hasil aktual |
|---|---|
| `npm run lint` | ✅ bersih (`oxlint`, tanpa temuan) |
| `npm run test` | ✅ **5 file, 27/27 test lulus** (tambahan `src/lib/admin/inquiries.test.ts`: status kontrak, label, hitungan, filter status/pencarian) |
| `npm run build` | ✅ lulus; chunk `AdminInquiries` terpisah `8,31 kB` (gzip `2,61 kB`), client `394,82 kB` (gzip `122,14 kB`), CSS `48,26 kB` (gzip `9,02 kB`) |
| Pemindaian bundle produksi (TC-19) | ✅ `rg -l "admin@demo|DEMO_ADMIN_CREDENTIALS|demo-session|admin-demo\.local" dist/client/assets` → tanpa hasil (`BUNDLE_CLEAN`) |
| `npx playwright test --project=chromium` | ✅ **30/30 lulus** (3,3 mnt) — tambahan 3 skenario admin: daftar + filter status, ubah status + catatan + riwayat, dan penugasan ke admin yang login |

Cakupan IMP-09 yang terverifikasi di mode demo:

- `/admin/inquiry`: filter status berhitung (Semua/Baru/Dihubungi/Terkualifikasi/Penawaran/Menang/Gagal), pencarian kode/nama/bisnis/email/pesan, master-detail desktop dan stack mobile.
- Detail: data kontak (email sebagai `mailto:`), produk, penanggung jawab, ubah status, catatan internal (maks. 2000 karakter), tombol "Tugaskan ke saya"/"Lepas penugasan", state sukses/error.
- Riwayat event append-only dengan aktor (sistem/Anda/admin) dan waktu `Asia/Jakarta` (WIB) melalui `formatJakartaDateTime`; timestamp internal tetap UTC.
- Dashboard: statistik permintaan (baru, sedang ditangani, penawaran, menang) dan lima permintaan terbaru dengan tautan langsung ke detail.
- Store demo `src/mocks/inquiryStore.ts` dipakai bersama oleh form publik (`POST /api/v1/inquiries`) dan handler admin (`GET/PATCH /api/v1/admin/inquiries…`), sehingga inquiry yang dikirim pengunjung muncul di antrean admin dalam sesi yang sama.
- Guard sesi demo: endpoint admin menolak permintaan tanpa login demo (`401`).

**Belum terverifikasi (tetap menunggu project Supabase + `.env`):**

- Penerapan `supabase/migrations/0005_inquiry_workflow.sql` (trigger catatan + RPC `admin_update_inquiry`) dan verifikasi grant/RLS nyata.
- TC-27..TC-33 terhadap data Supabase: perubahan status/penugasan tercatat sebagai event beraktor, PII hanya terbaca admin, dan dashboard akurat.
- Alur lintas sesi pengunjung → inquiry → admin dengan backend nyata (di demo hanya berlaku dalam satu sesi MSW di memori).
