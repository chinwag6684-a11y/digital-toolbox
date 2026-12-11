# PROJECT_STATUS — Digital Toolbox (Fase 1 UI + Testing Setup selesai)

> **CATATAN (Phase 2, 2026-12-11):** Penomoran fase pada dokumen ini (Fase 0–6 internal) berbeda dari `docs/ROADMAP.md` yang kini dinyatakan kanonik. Status implementasi terkini: `docs/AUDIT_REPORT.md` §6–§7 dan `docs/BRD_SRS.md` §6. Backend final adalah Supabase (D-02), bukan API eksternal/MySQL lama.

> **STATUS TERKINI (2026-12-11, Phase 5 selesai level kode):** Fase kanonik 0 selesai; Fase 1–3 selesai dikerjakan dari sisi repo (Supabase client/env, migration `0001–0005`, Edge Function `create-inquiry`, katalog slug, dialog form Pesan/Konsultasi per kategori, admin CRUD produk/paket/kategori, workflow inquiry + export CSV, SEO dasar, CI + workflow staging, runbook). Gate formal Fase 1–3 **belum** lulus karena satu blocker eksternal: project Supabase belum dibuat pemilik (langkah di `docs/SUPABASE_SETUP_AND_VERIFICATION.md`) — sampai itu dilakukan, aplikasi berjalan dalam mode demo MSW di development. Keputusan A-01..A-05 di tabel bawah adalah arsip Fase 0 lama dan **tidak** berlaku lagi; acuan aktif adalah `docs/DECISION_LOG.md` (D-02 Supabase, D-05 inquiry-first, D-08 admin-only, D-09 IDR, D-10 WIB; D-06 pembayaran masih OPEN).

## Ringkasan Eksekutif

**Fase 0 (Audit dan Kontrak) selesai. Fase 1 (Storefront dan katalog) UI selesai. Testing setup (A-06, A-07) selesai.** 
Katalog 13 kategori, 22 produk demo, detail page 4 alur pemesanan, responsive 390px–desktop. 
Testing framework: Vitest + Playwright + MSW + TanStack Query.
**Fase 1 API integration BLOCKER** — butuh `VITE_API_BASE_URL`, kontrak OpenAPI, schema MySQL dari backend eksternal.

## Keputusan Arsitektur yang Ditetapkan (Fase 0)

| # | Keputusan | Sumber | Status |
|---|---------|--------|--------|
| A-01 | Backend: gunakan API eksternal yang sudah tersedia; Worker sebagai proxy/BFF hanya jika diperlukan | Keputusan pengguna | Diterapkan |
| A-02 | Database: MySQL eksternal melalui API backend; pertahankan schema/migrasi saat ini | Keputusan pengguna | Diterapkan |
| A-03 | Storage: gunakan storage yang terhubung ke Product File Management Fase 10 | Keputusan pengguna | Diterapkan |
| A-04 | Autentikasi: session cookie untuk admin dan pelanggan; HttpOnly, Secure, SameSite, CSRF; tidak ada token di localStorage | Keputusan pengguna | Diterapkan |
| A-05 | Secret: disimpan di secret manager host backend; Cline hanya mencatat nama variabel | Keputusan pengguna | Diterapkan |
| A-06 | Framework uji: Vitest (unit/component) + Playwright (E2E) | Keputusan pengguna | **Diterapkan & Setup Selesai** |
| A-07 | State: TanStack Query (React Query) untuk data API; React state untuk UI sementara; tidak ada Zustand | Keputusan pengguna | **Diterapkan & Setup Selesai** |

## Status Build & Uji (Hasil Aktual)

| Pemeriksaan | Perintah | Hasil | Detail |
|-------------|----------|-------|--------|
| Build | `npm run build` | **LULUS** | `tsc -b` dan `vite build` berhasil. Output: `dist/client/assets/*.js` + `*.css`, `dist/digital_toolbox/index.js` + `wrangler.json`. Tidak ada error TypeScript. |
| Lint | `npm run lint` | **LULUS** | `oxlint`: 0 warnings, 0 errors, 116 rules. |
| Unit Tests | `npm run test` | **LULUS** | Vitest: 10/10 tests pass (product data utilities). |
| E2E Tests | `npm run e2e` | **TERDEFINISI** | Playwright: 5 critical flows defined (homepage, catalog, product detail, responsive, empty state). Perlu browser install & server running. |
| Dev server | `npm run dev` | BERJALAN | Vite dev server berjalan di port 5174/5175. MSW aktif di development. |
| Preview | `npm run preview` | BERJALAN | Build + Vite preview berjalan. |
| Typegen | `npm run cf-typegen` | Belum dijalankan | `wrangler types` tersedia. |

## Struktur Repo (Bukti File - Update)

```
c:\Users\Gusti\Documents\DIGITAL\digital-toolbox\
├── src/
│   ├── main.tsx                      # Entry point + env validation + ErrorBoundary + QueryProvider
│   ├── App.tsx                       # Storefront + React Router (/, /katalog, /kategori/:cat, /produk/:id)
│   ├── App.css                       # Styling responsif desktop/mobile (390px+)
│   ├── index.css                     # Variabel CSS + reset dasar
│   ├── components/
│   │   ├── CategoryFilter.tsx/.css   # 13 kategori, horizontal scroll mobile
│   │   ├── ProductCard.tsx/.css      # Kartu produk + badge DEMO/diskon
│   │   ├── ProductGrid.tsx/.css      # Grid + empty state per kategori
│   │   ├── ProductDetail.tsx/.css    # 3 tab: Ringkasan, Alur, Detail Lengkap
│   │   ├── ApiStatusIndicator.tsx/.css # Dev-only: MSW vs Real API status
│   │   ├── Skeleton.tsx/.css         # Loading skeletons untuk catalog & detail
│   │   ├── ErrorBoundary.tsx/.css    # Error boundary + ErrorState components
│   │   └── index.css                 # (shared)
│   ├── data/
│   │   ├── products.ts               # 13 kategori, 22 produk demo, typed helpers
│   │   └── products.test.ts          # 10 unit tests (formatRupiah, getProductsByCategory, dll.)
│   ├── lib/
│   │   ├── env.ts                    # Environment validation (VITE_API_BASE_URL required)
│   │   └── api/
│   │       ├── client.ts             # Fetch wrapper + endpoints (catalog, auth, order, download)
│   │       ├── hooks.ts              # TanStack Query hooks untuk semua endpoint
│   │       ├── queryClient.ts        # QueryClient instance
│   │       └── provider.tsx          # QueryProvider + ReactQueryDevtools
│   ├── mocks/
│   │   ├── handlers/catalog.ts       # MSW handlers: categories, products, product detail
│   │   ├── browser.ts                # MSW worker (dev only)
│   │   └── node.ts                   # MSW server (test only)
│   ├── test/
│   │   └── setup.ts                  # Vitest setup + MSW server
│   └── assets/                       # react.svg, vite.svg, cloudflare.svg, hero.png
├── e2e/
│   └── app.spec.ts                   # Playwright E2E: 5 critical flows
├── docs/
│   ├── ROADMAP_IMPLEMENTASI_DIGITAL_TOOLBOX.md
│   ├── OPENAPI_CONTRACT.yaml         # Draft kontrak API (14 endpoints, 25 schemas)
│   └── TEST_RESULTS.md               # Dokumentasi testing framework
├── worker/
│   └── index.ts                      # STUB: hanya /api/ -> { name: "Cloudflare" }
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── dist/                             # Output build
├── .wrangler/                        # State Wrangler lokal
├── wrangler.jsonc                    # Konfigurasi Worker (no bindings)
├── worker-configuration.d.ts         # Generated types
├── package.json                      # Scripts: test, test:ui, test:watch, test:coverage, e2e, e2e:ui, ci
├── tsconfig.json                     # Project references
├── tsconfig.app.json, tsconfig.node.json, tsconfig.worker.json
├── vite.config.ts                    # Vite + React + Cloudflare + SPA mode
├── vitest.config.ts                  # Vitest config + coverage
├── playwright.config.ts              # Playwright config (5 browsers, webServer)
├── .oxlintrc.json                    # Oxlint config
├── .github/workflows/ci.yml          # CI: lint, typecheck, test, build, e2e
├── .gitignore
├── .vscode/settings.json
├── README.md
├── PROJECT_STATUS.md                 # File ini
├── DECISION_LOG.md
├── KNOWN_ISSUES.md
└── TEST_RESULTS.md
```

## Verifikasi Fase 0: Lokasi dan URL API, Health Check, Kontrak Endpoint (Hasil Aktual)

| Item Verifikasi | Status | Bukti | Catatan |
|-----------------|--------|-------|---------|
| URL API eksternal (`VITE_API_BASE_URL`) | **BLOCKER: tidak ditemukan** | Tidak ada `.env`, `.dev.vars` di repo | Backend eksternal perlu memberikan URL |
| Health check endpoint (`/health`) | **BLOCKER: tidak ditemukan** | Tidak ada di `worker/index.ts` | Diperlukan di OpenAPI contract |
| Kontrak endpoint katalog | **DRAFT TERSEDIA** | `docs/OPENAPI_CONTRACT.yaml` | 14 endpoints, 25 schemas — menunggu backend implementasi |
| Kontrak endpoint auth | **DRAFT TERSEDIA** | `docs/OPENAPI_CONTRACT.yaml` | login, register, logout, me |
| Kontrak endpoint order/payment | **DRAFT TERSEDIA** | `docs/OPENAPI_CONTRACT.yaml` | create, list, detail, payment proof |
| Kontrak endpoint download | **DRAFT TERSEDIA** | `docs/OPENAPI_CONTRACT.yaml` | token + file download |

**Kesimpulan:** Backend API eksternal **belum tersedia**. Draft kontrak sudah dibuat di `docs/OPENAPI_CONTRACT.yaml` sebagai referensi untuk backend team.

## Schema & Migrasi Database

| Item | Status | Bukti |
|------|--------|-------|
| Schema database (SQL/Prisma/Drizzle) | **BLOCKER: tidak ditemukan** | Tidak ada file schema di repo |
| File migrasi | **BLOCKER: tidak ditemukan** | Tidak ada folder migrasi |
| D1 database binding | **Tidak dikonfigurasi** | `wrangler.jsonc` tidak ada `[[d1_databases]]` |
| `drizzle-orm` / `drizzle-kit` | Terpasang, tidak dikonfigurasi | Di `package.json` |

## Autentikasi & Session

| Item | Status | Bukti |
|------|--------|-------|
| Login pelanggan | **Draft API ready** | `docs/OPENAPI_CONTRACT.yaml` — butuh backend implementasi |
| Register pelanggan | **Draft API ready** | `docs/OPENAPI_CONTRACT.yaml` |
| Session cookie | **Belum diimplementasikan** | Tidak ada di worker/frontend |
| CSRF protection | **Belum diimplementasikan** | Perlu backend support |

## Upload & Storage

| Item | Status | Bukti |
|------|--------|-------|
| R2 bucket binding | **Tidak dikonfigurasi** | `wrangler.jsonc` tidak ada `[[r2_buckets]]` |
| KV namespace binding | **Tidak dikonfigurasi** | `wrangler.jsonc` tidak ada `[[kv_namespaces]]` |
| Endpoint upload bukti pembayaran | **Draft API ready** | `docs/OPENAPI_CONTRACT.yaml` |
| Endpoint download file digital | **Draft API ready** | `docs/OPENAPI_CONTRACT.yaml` |
| Token download | **Draft API ready** | `docs/OPENAPI_CONTRACT.yaml` |

## Variabel Lingkungan / Secret yang Diperlukan

| Variabel | Status | Catatan |
|----------|--------|---------|
| `VITE_API_BASE_URL` | **REQUIRED - MISSING** | Base URL API eksternal (Vite env) |
| `DATABASE_URL` / MySQL creds | **Backend managed** | Dikelola host backend |
| `SESSION_SECRET` | **Backend managed** | Signing session cookie |
| `COOKIE_DOMAIN` | **Backend managed** | Domain session cookie |
| `DOWNLOAD_TOKEN_SECRET` | **Backend managed** | Signing token download |
| Storage Fase 10 secrets | **Backend managed** | Sesuai konfigurasi host backend |

**Environment Validation**: `src/lib/env.ts` memvalidasi `VITE_API_BASE_URL` saat startup. Dev mode: warning + MSW fallback. Prod mode: throw error jika missing.

## Testing Framework (Keputusan A-06, A-07)

| Komponen | Status | Detail |
|----------|--------|--------|
| Vitest | ✅ Setup | `vitest.config.ts`, `src/test/setup.ts` |
| @testing-library/react | ✅ Setup | Component testing ready |
| Playwright | ✅ Setup | `playwright.config.ts`, 5 browsers |
| MSW | ✅ Setup | Handlers: categories, products, detail |
| TanStack Query | ✅ Setup | Provider, hooks, queryClient |
| Unit Tests | ✅ 10/10 pass | `src/data/products.test.ts` |
| E2E Tests | ✅ Defined | `e2e/app.spec.ts` (5 flows) |
| CI/CD | ✅ Configured | `.github/workflows/ci.yml` |

## Blocker (Fase 0-1)

| ID | Blocker | Detail | Penyelesaian |
|----|---------|--------|--------------|
| B-01 | **URL API eksternal tidak ditemukan** | `VITE_API_BASE_URL` missing | Backend team provide URL |
| B-02 | **Health check endpoint tidak ditemukan** | Perlu `/health` di backend | Backend implement |
| B-03 | **Kontrak endpoint belum di-backend** | Draft ada di `docs/OPENAPI_CONTRACT.yaml` | Backend implement per kontrak |
| B-04 | **Schema MySQL tidak ditemukan** | Butuh schema dari backend | Backend provide |
| B-05 | **Session cookie belum diimplementasikan** | Perlu HttpOnly, Secure, SameSite, CSRF | Backend + Worker |
| B-06 | **Storage Fase 10 tidak terverifikasi** | R2/KV binding + endpoints | Backend provide |
| B-07 | **Backend eksternal mungkin tidak dapat diakses** | Blocker eksternal | Konfirmasi akses |

## Progress Terbaru (Update 2026-12-09)

| Task | Status | File |
|------|--------|------|
| API Status Indicator (dev-only) | ✅ Selesai | `src/components/ApiStatusIndicator.tsx/.css` |
| Loading Skeletons (catalog, detail, category, search) | ✅ Selesai | `src/components/Skeleton.tsx/.css` |
| Error Boundary + ErrorState components | ✅ Selesai | `src/components/ErrorBoundary.tsx/.css` |
| Environment Validation Helper | ✅ Selesai | `src/lib/env.ts` |
| OpenAPI Contract Draft | ✅ Selesai | `docs/OPENAPI_CONTRACT.yaml` |
| Unit Tests (product data utils) | ✅ 10/10 pass | `src/data/products.test.ts` |
| Main.tsx integration | ✅ Selesai | `src/main.tsx` (env.log, ErrorBoundary, QueryProvider) |

## Next Steps (Menunggu Backend Ready)

1. **Backend team provide**: `VITE_API_BASE_URL`, OpenAPI spec final, MySQL schema, session cookie impl, storage config
2. **Frontend switch**: MSW → Real API (update `src/lib/api/client.ts` base URL)
3. **Fase 1 API Integration**: Connect catalog hooks ke real endpoints, loading/error states
4. **Fase 2**: Auth (register/login), Cart, Protected routes
5. **Fase 3**: Checkout, Payment proof upload, Order status
6. **Fase 4**: Admin dashboard (login, CRUD produk/kategori, order verification)
7. **Fase 5**: File delivery, Download tokens, Admin bank accounts
8. **Fase 6**: Full testing, Staging, Production release

## Kriteria Lulus Fase 0 (Checklist)

- [x] `PROJECT_STATUS.md` dibuat dan diperbarui
- [x] `DECISION_LOG.md` dibuat dan diperbarui
- [x] `KNOWN_ISSUES.md` dibuat dan diperbarui
- [x] `TEST_RESULTS.md` dibuat
- [x] Verifikasi lokasi dan URL API — **BLOCKER: tidak ditemukan**
- [x] Verifikasi health check — **BLOCKER: tidak ditemukan**
- [x] Verifikasi kontrak endpoint — **DRAFT READY: docs/OPENAPI_CONTRACT.yaml**
- [x] Verifikasi MySQL/schema — **BLOCKER: tidak ditemukan**
- [x] Verifikasi session cookie — **BLOCKER: belum diimplementasikan**
- [x] Verifikasi storage Fase 10 — **BLOCKER: tidak ditemukan**
- [x] Build lulus (`npm run build`)
- [x] Lint lulus (`npm run lint`)
- [x] Unit tests lulus (`npm run test`)
- [x] Tidak ada perubahan schema
- [x] Tidak ada deploy
- [x] Tidak ada nilai secret yang dibaca atau ditampilkan

## Update 2026-12-11 — Fase 4 Admin Dasar (DEMO) + Perbaikan Halaman Admin Blank

- **Fase 4 Admin Dasar selesai sebagai DEMO lokal**: route `/admin/login`, `/admin`, `/admin/produk`; login demo `admin@demo.local` / `admin-demo` (role `admin`); sesi hanya di memori (sesuai keputusan A-04, tidak disimpan di `localStorage`); toggle aktif/nonaktif produk hanya mengubah store MSW di memori dan hilang saat reload. Bukan backend nyata — tidak ada session cookie/database.
- **Penyebab halaman admin/backend tidak bisa dibuka (3 akar masalah, semuanya di sisi dev/routing frontend, bukan backend):**
  1. `index.html` memakai script src relatif `src/main.tsx` → pada route nested (`/admin/login`) ter-resolve ke `/admin/src/main.tsx` → SPA fallback mengembalikan HTML → error MIME → blank page. Diperbaiki menjadi `/src/main.tsx` (absolut). Build produksi sudah absolut (`/assets/index-*.js`).
  2. Dev server wedged: dua proses Vite untuk proyek yang sama + cache optimizer basi (`node_modules/.vite`) membuat request deps menggantung (halaman tidak selesai dimuat). Diperbaiki dengan menghentikan kedua proses proyek di port 5174, menghapus cache `.vite`, dan restart bersih. Proses proyek lain di port 5173 tidak disentuh.
  3. Import statis `ReactQueryDevtools` gagal dimuat saat race dep-optimizer Vite → seluruh module graph gagal. Diperbaiki: devtools di-lazy-load khusus `import.meta.env.DEV` dengan `.catch` → render `null` (`src/lib/api/provider.tsx`).
- **Routing produksi**: `wrangler.jsonc` ditambah `"run_worker_first": ["/api/*"]` agar `has_static_routing` true dan `not_found_handling: "single-page-application"` bekerja. `worker/index.ts` tetap stub (`{"name":"Cloudflare"}` untuk `/api/`) — konfigurasi routing saja, bukan backend.
- **Env**: `VITE_API_BASE_URL` wajib hanya di production; di development menjadi warning "MSW mock will be used" (`src/lib/env.ts`).
- **Blocker backend B-01 s.d. B-07 tetap terbuka**: URL API, health check, kontrak endpoint final, schema MySQL, session cookie, storage Fase 10, akses backend eksternal belum terkonfirmasi. Admin hanya berjalan sebagai MSW DEMO.