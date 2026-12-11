# AUDIT REPORT — Digital Toolbox (Phase 1: Audit Proyek Existing)

**Tanggal audit:** 2026-12-11
**Lokasi repo:** `C:\Users\Gusti\Documents\DIGITAL\digital-toolbox` (di dalam workspace `C:\Users\Gusti\Documents\DIGITAL`)
**Metode:** pemeriksaan read-only terhadap seluruh source code, konfigurasi, dan dokumentasi; menjalankan `lint`, `test`, `build`, dan e2e Chromium sebagai bukti aktual.
**Batasan Phase 1 yang dipatuhi:** tidak ada perubahan source code, tidak ada instalasi/penghapusan dependency, tidak ada migration, tidak ada perubahan konfigurasi, tidak ada refactoring, tidak ada deployment. Satu-satunya file yang dibuat adalah laporan ini.
**Status:** MENUNGGU REVIEW — tidak dilanjutkan ke Phase 2 sebelum disetujui.

---

## 1. Ringkasan kondisi proyek

Proyek adalah **frontend React + Vite + TypeScript** yang berasal dari template `create-cloudflare` (1 commit awal di git). Di atasnya telah dibangun:

- **Storefront DEMO** yang berfungsi penuh sebagai katalog statis: beranda, katalog + filter kategori + pencarian lokal, halaman kategori, detail produk dengan tab, halaman 404.
- **Admin DEMO (Fase 4 parsial)** berbasis MSW: halaman login demo, dashboard ringkasan, daftar produk dengan toggle aktif/nonaktif. Sesi hanya di memori; tidak ada backend, database, atau session cookie nyata.
- **API layer + MSW handlers** (`src/lib/api/`, `src/mocks/`) yang meniru kontrak draft `docs/OPENAPI_CONTRACT.yaml`, hanya aktif di development.
- **Dokumentasi baseline lengkap** di `docs/` (16 file), ditambah dokumen kerja di root repo (`PROJECT_STATUS.md`, `DECISION_LOG.md`, `KNOWN_ISSUES.md`, `TEST_RESULTS.md`).

Kondisi build sehat: lint bersih, unit test 13/13, build produksi berhasil. Namun proyek **belum memiliki backend apa pun**: `worker/index.ts` masih stub template yang menjawab `{"name":"Cloudflare"}` untuk semua `/api/*`. Seluruh fitur transaksional (inquiry, order, pembayaran, unduhan file, akun pelanggan) belum terimplementasi end-to-end.

Temuan struktural terpenting: **ada tiga arah arsitektur yang berbeda-beda hidup berdampingan di repo** dan belum diselaraskan (detail di §10):

1. `docs/` baseline mengusulkan **Supabase** (PostgreSQL + Auth + Storage + RLS) dengan model bisnis **katalog + inquiry** (D-02 masih PROPOSED).
2. `DECISION_LOG.md` di root mencatat keputusan terpisah **A-01 s.d. A-07**: API eksternal yang sudah ada + MySQL eksternal + session cookie.
3. Implementasi kode saat ini mengikuti draft **order/payments/download** (`docs/OPENAPI_CONTRACT.yaml`, `src/lib/api/client.ts`) yang tidak dikenal di kedua dokumen di atas.

Sesuai aturan audit, konflik ini **dicatat, bukan diputuskan** oleh auditor. Keputusan ada di §12.

---

## 2. Teknologi dan versi yang ditemukan

| Komponen | Aktual (package.json / terpasang) | Keterangan |
|---|---|---|
| Bahasa | TypeScript `~7.0.2` (terpasang 7.0.2) | Mode strict melalui `tsc -b` + `tsconfig.app.json` |
| Frontend | React `^19.3.1` (19.3.1), React DOM `^19.3.1` | |
| Build tool | Vite `^8.4.0` (8.4.1), `@vitejs/plugin-react` `^6.3.0` (6.3.1) | |
| Routing | `react-router-dom` `^7.18.7` **dan** `react-router` `^8.5.3` | Keduanya terpasang; kode hanya mengimpor `react-router-dom` (§4) |
| Server state | `@tanstack/react-query` `^5.108.7` + devtools `^5.108.7` | Devtools di-lazy-load khusus dev |
| Mock API | `msw` `^3.0.10` | Hanya development (`import.meta.env.DEV`) |
| Validasi | `zod` `^4.6.7` | Terpasang, tidak ditemukan penggunaan di `src/` |
| Cloudflare | `@cloudflare/vite-plugin` `^1.72.1`, `wrangler` `^4.171.0` | Worker stub, static assets SPA |
| Lint | `oxlint` `^1.94.0` (terpasang 1.96.0), `.oxlintrc.json` | Script `lint` = `oxlint` (tanpa typecheck terpisah; typecheck melekat di `build`) |
| Unit test | `vitest` `^5.1.2`, `jsdom`, Testing Library (`react`, `dom`, `jest-dom`, `user-event`) | `vitest.config.ts` + `src/test/setup.ts` |
| E2E | `@playwright/test` `^1.65.2` | `playwright.config.ts`: 5 project (Chromium, Firefox, WebKit, Mobile Chrome, Mobile Safari) |
| Styling | CSS murni per komponen + CSS variables (`src/index.css`, `src/App.css`, dll.) | Tidak ada framework CSS yang dipakai (§4) |
| Package manager | npm (`package-lock.json`) | Tidak ada `yarn.lock`/`pnpm-lock.yaml` |
| Node | CI memakai Node `22.x` (`.github/workflows/ci.yml`) | Versi lokal tidak dikunci (tidak ada `.nvmrc`/`engines`) |
| Database | **Tidak ada** | Tidak ada schema, migration, atau koneksi DB di repo |
| Auth | **Tidak ada** (hanya simulasi demo MSW) | Tidak ada Supabase Auth, session cookie, atau provider lain |
| Storage | **Tidak ada** | Tidak ada binding R2/KV di `wrangler.jsonc` |
| Hosting | Cloudflare (Workers static assets) via `wrangler.jsonc` | Belum ada bukti deployment; dilarang deploy tanpa persetujuan |

Entry point: `index.html` → `/src/main.tsx` → `src/App.tsx` (router). Worker: `worker/index.ts`.

---

## 3. Struktur folder aktual

```text
digital-toolbox/
├── .github/workflows/ci.yml        CI: lint+typecheck, unit, build, e2e, check-all
├── docs/                           Baseline dokumentasi (16 file .md + OPENAPI_CONTRACT.yaml)
│   ├── AGENT_INSTRUCTIONS.md  API_CONTRACT.md   ARCHITECTURE.md   BACKLOG.md
│   ├── BRD_SRS.md             CHANGELOG.md      DATA_MODEL.md     DECISION_LOG.md
│   ├── DEPLOYMENT_RUNBOOK.md  OPENAPI_CONTRACT.yaml (draft, 775 baris)
│   ├── PROJECT_BRIEF.md       README.md         RISK_REGISTER.md
│   ├── ROADMAP.md             SECURITY_PRIVACY.md
│   ├── TEST_STRATEGY.md       UI_BLUEPRINT.md
├── e2e/app.spec.ts                 Playwright spec (17 test)
├── public/
│   ├── favicon.svg  icons.svg      icons.svg tidak direferensikan kode
│   └── mockServiceWorker.js        File MSW (dev saja)
├── src/
│   ├── App.tsx / App.css           Router + Navbar, Hero, Home, Catalog, About, Footer, 404 (389 baris)
│   ├── main.tsx                    Bootstrap: env.log, MSW dev-only, ErrorBoundary, QueryProvider
│   ├── index.css                   CSS variables & reset (71 baris)
│   ├── assets/                     cloudflare.svg hero.png react.svg vite.svg (sisa template, tidak dipakai)
│   ├── components/
│   │   ├── admin/                  AdminAuth, AdminLogin, AdminLayout, AdminDashboard,
│   │   │                           AdminProducts, adminSession, Admin.css
│   │   ├── ApiStatusIndicator      Indikator dev-only (MSW/Real API), polling /health 30 dtk
│   │   ├── CategoryFilter, ProductCard, ProductGrid, ProductDetail (+ CSS masing-masing)
│   │   ├── ErrorBoundary (+ ErrorState, NetworkErrorState) dan Skeleton (+ CSS)
│   ├── data/products.ts            22 produk DEMO + helper (796 baris); products.test.ts
│   ├── lib/
│   │   ├── api/client.ts           catalogApi, authApi, orderApi, downloadApi, adminApi
│   │   ├── api/hooks.ts            16 hooks React Query
│   │   ├── api/provider.tsx        QueryProvider (+ devtools lazy dev)
│   │   ├── api/queryClient.ts
│   │   ├── demoAdmin.ts            Kredensial & user demo admin
│   │   └── env.ts (+ env.test.ts)  Validasi VITE_API_BASE_URL dll.
│   ├── mocks/                      browser.ts, node.ts, handlers/catalog.ts, handlers/admin.ts
│   └── test/setup.ts
├── worker/index.ts                 Stub: /api/* → {"name":"Cloudflare"}; selainnya 404
├── worker-configuration.d.ts       Tipe hasil `wrangler types` (file generated besar)
├── index.html  vite.config.ts  wrangler.jsonc  tsconfig*.json
├── vitest.config.ts  playwright.config.ts  .oxlintrc.json  .gitignore
├── package.json  package-lock.json
├── DECISION_LOG.md  KNOWN_ISSUES.md  PROJECT_STATUS.md  TEST_RESULTS.md   Dokumen kerja root
├── README.md                       Masih template bawaan Vite (bukan README proyek)
├── install1.txt  install2.txt      Sisa output perintah npm (debris)
├── scripts/                        Folder kosong (script verifikasi sementara sudah dihapus)
├── dist/  .wrangler/               Artefak build & state lokal Miniflare (diabaikan git)
└── test-results/  playwright-report/  Artefak e2e dari run audit ini (belum diabaikan git — lihat §8)
```

Routing aktual (`src/App.tsx`):

| Route | Komponen | Jenis |
|---|---|---|
| `/` | `HomePage` (Navbar + Hero + CatalogPage + About + Footer) | Publik, data statis demo |
| `/katalog` | `CatalogPage` | Publik, data statis demo |
| `/kategori/:category` | `CatalogPage` | Publik, data statis demo |
| `/produk/:id` | `ProductDetail` | Publik, data statis demo |
| `/admin/login` | `AdminLogin` | Demo MSW |
| `/admin` (index) | `AdminDashboard` | Demo MSW, dijaga `RequireAdmin` |
| `/admin/produk` | `AdminProducts` | Demo MSW, dijaga `RequireAdmin` |
| `*` | `NotFoundPage` | Publik |

Catatan struktur: tidak ada folder `supabase/`, `pages/`, `layouts/`, `modules/`, `services/`, `hooks/`, `types/` seperti disarankan `docs/ARCHITECTURE.md` §5. Struktur aktual berbentuk komponen datar per fitur — masih sehat untuk skala saat ini, tetapi berbeda dari usulan baseline.

---

## 4. Kondisi dependency

`npm ls --depth=0` bersih (semua package terpasang sesuai `package.json`, tidak ada extraneous/invalid). `npm audit`: **4 moderate, 0 high, 0 critical**.

Masalah dependency yang ditemukan:

| # | Temuan | Bukti |
|---|---|---|
| D-1 | **Dua library router sekaligus**: `react-router-dom@7.18.7` dan `react-router@8.5.3`. Kode hanya mengimpor `react-router-dom`. Perbedaan major version berisiko konflik peer (CI memakai `npm ci --legacy-peer-deps`). | `package.json:29-30`; grep import di `src/` hanya menemukan `react-router-dom` |
| D-2 | **Dependency terpasang tetapi tidak digunakan sama sekali di `src/`**: `drizzle-orm`, `drizzle-kit`, `tailwindcss`, `@tailwindcss/vite`, `postcss`, `autoprefixer`, `zod`. | Grep `supabase|drizzle|tailwind` di `src/` = 0 hasil; tidak ada direktif Tailwind di CSS |
| D-3 | Tidak ada pemindaian secret/advisory otomatis di CI (belum ada `npm audit`/secret scanning pada `.github/workflows/ci.yml`). | `ci.yml` hanya lint, unit, build, e2e |
| D-4 | Aset template tidak terpakai: `src/assets/hero.png`, `react.svg`, `vite.svg`, `cloudflare.svg`, `public/icons.svg` tidak direferensikan kode mana pun. | Grep di `src/` = 0 hasil |

Tidak ada dependency yang kritis hilang untuk kondisi saat ini; D-1 dan D-2 adalah kandidat pembersihan yang memerlukan persetujuan (aturan B.5 melarang penghapusan tanpa persetujuan).

---

## 5. Kondisi desain dan UI

Audit UI dilakukan terhadap kode (`src/App.css`, `src/index.css`, CSS per komponen) dan hasil verifikasi browser sesi sebelumnya pada kode yang sama (desktop 1280px dan mobile 390px, tanpa overflow horizontal). Standar acuan: `docs/UI_BLUEPRINT.md` + Bagian G Master Prompt.

### 5.1 Yang sudah sesuai

- **Bahasa Indonesia** di seluruh UI publik dan admin; format Rupiah via `formatRupiah` (ntd: `src/data/products.ts`), contoh "Rp79.000"; tanggal belum banyak dipakai.
- **Mobile-first & responsif**: breakpoint konsisten di semua file CSS — `1024px`, `768px` (detail/admin), `640px`, `420px`, `390px`; didukung `prefers-reduced-motion`. Verifikasi browser: tidak ada horizontal overflow di 1280px maupun 390px pada `/`, `/katalog`, `/admin/login`.
- **Katalog**: filter kategori (pill/tablist), pencarian teks (nama/deskripsi/tag), hitungan hasil, empty state berbahasa Indonesia, kartu produk dengan badge DEMO, diskon, dan harga coret.
- **Detail produk**: breadcrumb, tab Ringkasan / Alur Pemesanan / Detail Lengkap, harga, estimasi, deliverables, revisi, metode penyerahan, badge & notice DEMO yang jelas; tombol beli non-demo dinonaktifkan secara jujur untuk produk demo.
- **Admin demo**: banner "MODE DEMO (MSW)" eksplisit, label form jelas, `autoComplete`, pesan error dari API, state loading/error/empty pada dashboard & produk, tombol toggle dengan `aria-pressed` dan label aksesibel.
- **Aksesibilitas dasar**:assistant role/labels pada nav, tablist/tab, breadcrumb `aria-label`/`aria-current`, `aria-live` pada status, ikon dekoratif `aria-hidden`.
- **Kejujuran demo**: produk ditandai `isDemo: true` + badge DEMO; dashboard admin menyatakan angka bukan data nyata.

### 5.2 Gap UI/UX (prioritas sesuai dampak pengguna)

| # | Gap | Bukti |
|---|---|---|
| U-1 | **Fokus keyboard tidak terlihat** untuk tombol/tautan/tab. Seluruh CSS hanya memiliki satu aturan `:focus` (`.admin-input:focus`). Bertentangan dengan G.7. | Grep `:focus` di semua CSS = 1 hasil |
| U-2 | **Tombol mati**: "💬 Tanya Produk" di detail produk tidak memiliki handler sama sekali; "Masuk"/"Daftar" di navbar `disabled` tanpa halaman tujuan. | `ProductDetail.tsx:98-100`; `App.tsx:48-49` |
| U-3 | **Tautan footer placeholder** (`href="#"`): Karir, Kontak, Pusat Bantuan, Kebijakan Privasi, Syarat & Ketentuan, Cookies, ikon sosial. Bertentangan dengan `UI_BLUEPRINT.md` §5 ("Jangan membuat menu placeholder") dan G.5. | `App.tsx:307-329` |
| U-4 | **Pencarian hero tidak berfungsi**: form pencarian beranda menavigasi ke `/katalog?search=...` (`App.tsx:217`), tetapi `CatalogPage` tidak pernah membaca parameter `search` dari URL — kata kunci hilang. Pencarian di dalam katalog sendiri berfungsi. | `App.tsx:115-211` (tidak memakai `useSearchParams`) |
| U-5 | **Tidak ada alur inquiry/konsultasi dari katalog/detail** — padahal BR-03/FR-03..05 (P0) dan G.6 mensyaratkan "Mengirim permintaan konsultasi atau demo" + reference code (UI_BLUEPRINT §1, §5). Satu-satunya CTA adalah tombol beli (disabled untuk demo) dan tombol "Tanya Produk" yang mati (U-2). | Seluruh `src/` tidak memiliki komponen/form inquiry |
| U-6 | **State wajib belum lengkap di halaman publik**: komponen Skeleton ada (`src/components/Skeleton.tsx`) tetapi tidak dipakai di halaman publik mana pun, dan halaman publik tidak memiliki error state karena datanya statis. Loading/empty/error/success wajib (UI_BLUEPRINT §4, G.5) baru terpenuhi di admin demo. | Grep `Skeleton` di luar file-nya = 0 penggunaan di publik |
| U-7 | **Ikonografi emoji tidak konsisten** (🧰 🔍 🏆 💼 🚀 🔒 🎯 📷 🐦 dll.) sebagai pengganti sistem ikon; berisiko tidak konsisten antar platform dan terlihat kurang profesional untuk target direktur/manajer (G.1, G.3). | Tersebar di `App.tsx`, `data/products.ts`, komponen |
| U-8 | **Klaim yang belum terbukti** pada beranda: badge "🏆 Terpercaya", kartu "Status Transparan — Pantau proses pesanan dan status pembayaran", poin "Proses pesanan dan pembayaran yang jelas", "File digital tersedia setelah pembayaran disetujui" — fitur-fitur tersebut tidak ada. Bertentangan dengan `PROJECT_BRIEF.md` §6. | `App.tsx:103-108, 246-249`; tag produk `'bestseller'` di `products.ts` |
| U-9 | **Komponen wajib G.5 yang belum ada**: breadcrumb hanya di detail produk; tidak ada Modal, Toast, Pagination, Select, Dropdown, Sidebar admin (admin memakai topbar), tabel (admin memakai daftar kartu), konfirmasi tindakan. Sebagian wajar belum dibutuhkan; dicatat sebagai gap blueprint, bukan cacat. | Inventaris `src/components/` |
| U-10 | **Perbandingan produk & demo visual tidak ada** (G.6: "membandingkan manfaat", "melihat gambar atau demo"). Gambar produk masih emoji. | `ProductDetail.tsx:57` (`product-emoji-large`) |
| U-11 | Duplikasi katalog di beranda (`HomePage` menyematkan `CatalogPage`) membuat dua pengalaman katalog yang sama; bukan bug, tetapi keputusan UX yang perlu disadari. | `App.tsx:224` |

### 5.3 Konsistensi visual

CSS variables terpusat (`--accent #922cff`, dsb.) dan dipakai konsisten; tipografi satu keluarga sistem. Tidak ditemukan inkonsistensi warna/spacing yang mencolok. Kelemahan utama adalah U-1, U-2, U-3, U-5 di atas.

---

## 6. Fitur yang sudah berfungsi

Terbatas pada mode **DEMO lokal** (data statis + MSW). Semua item di bawah berlabel demo dan tidak terhubung ke backend nyata.

| Fitur | Bukti | Catatan |
|---|---|---|
| Katalog publik: daftar, filter kategori, pencarian lokal, empty state | `App.tsx` `CatalogPage`, `ProductGrid`, `CategoryFilter` | Data dari `src/data/products.ts` (22 produk demo), bukan API |
| Detail produk: breadcrumb, tab, harga/diskon, alur pemesanan per jenis produk | `ProductDetail.tsx`, helper di `products.ts` | CTA beli jujur nonaktif untuk demo |
| Routing SPA + fallback dev/prod + halaman 404 | `App.tsx` routes, `vite.config.ts`, `wrangler.jsonc` | Direct navigation terverifikasi 200 |
| Admin demo: login, proteksi route `RequireAdmin`, logout | `AdminAuth.tsx`, `AdminLogin.tsx`, `mocks/handlers/admin.ts` | Simulasi MSW; kredensial demo ditampilkan terbuka |
| Admin demo: dashboard ringkasan + toggle aktif/nonaktif produk | `AdminDashboard.tsx`, `AdminProducts.tsx` | Efek hanya di memori MSW sesi berjalan |
| API layer + React Query hooks (catalog & admin) | `src/lib/api/client.ts`, `hooks.ts` | Storefront publik **belum** memakai hooks ini (masih data statis) |
| MSW handlers katalog & admin (dev) | `src/mocks/handlers/*` | Tidak masuk bundle produksi |
| Error boundary global + ErrorState admin | `src/components/ErrorBoundary.tsx` | |
| Validasi environment + indikator status API dev-only | `src/lib/env.ts`, `ApiStatusIndicator.tsx` | |
| Unit test utilitas produk & env | `products.test.ts`, `env.test.ts` | 13 test |
| CI pipeline (lint/typecheck/unit/build/e2e) | `.github/workflows/ci.yml` | Belum terbukti hijau di GitHub (lihat §8) |

---

## 7. Fitur yang belum selesai / belum ada

| Fitur (referensi kebutuhan) | Status aktual |
|---|---|
| Inquiry / permintaan konsultasi: form publik, validasi server, reference code, penyimpanan DB (BR-03, FR-04, FR-05, DT-009) | **Tidak ada sama sekali** — tidak ada komponen, route, handler, maupun endpoint |
| Admin inquiry workflow: list, detail, status `new→…→won/lost`, assignment, catatan, audit event (BR-05, FR-08, DT-011) | **Tidak ada** |
| Admin CRUD produk penuh: create/edit/archive (FR-06, DT-010) | Baru toggle aktif/nonaktif demo; tidak ada create/edit/archive |
| Admin CRUD kategori (FR-07, DT-010) | **Tidak ada** — kategori hanya konstanta di `products.ts` |
| Pengaturan dasar platform (UI_BLUEPRINT §2) | **Tidak ada** |
| Akun pelanggan: register/login/riwayat (BR-06 P1, FR-09) | Tombol Masuk/Daftar disabled; `authApi.register` ada di client tetapi tanpa UI/handler |
| Keranjang, checkout, order, upload bukti bayar, unduhan file | API client & hooks ada (`orderApi`, `downloadApi`) tetapi **tanpa UI, tanpa handler MSW, tanpa backend** |
| Pembayaran online (BR-07, P2) | Tidak ada — dan memang ditunda per D-06 di baseline |
| Backend/database/storage/auth nyata (DT-004, DT-005) | **Tidak ada** — tidak ada Supabase, MySQL, schema, migration, RLS, atau storage binding |
| `.env.example` (DT-003, SECURITY_PRIVACY §1) | **Tidak ada** file `.env*` sama sekali di repo |
| Tentang/Kontak sebagai halaman (UI_BLUEPRINT §1) | Hanya section "Tentang" di beranda; tautan Kontak mati (U-3) |
| SEO dasar: Open Graph / Twitter Card (NFR-06) | `index.html` hanya memiliki `description` + `theme-color`; belum ada OG tags |
| Halaman publik memakai API/hooks | Katalog publik masih memakai data statis `PRODUCTS`, bukan `useProducts` |

---

## 8. Error dan masalah teknis

Hasil perintah aktual (2026-12-11, urutan lint → test → build):

| Perintah | Hasil aktual |
|---|---|
| `npm run lint` | ✅ Bersih, 0 warning/error |
| `npm run test` | ✅ 2 file, **13/13 test lulus** |
| `npm run build` | ✅ Lulus: client JS 377,08 kB (gzip 116,40 kB) + CSS 42,18 kB; tanpa chunk MSW; aset absolut `/assets/index-*.js` |
| `npx playwright test --project=chromium` | ⚠️ **10 lulus, 7 gagal** dari 17 (2,8 menit) — rincian di bawah |
| `npm audit` | ℹ️ 4 moderate, 0 high, 0 critical |

Kegagalan e2e Chromium (semuanya pertentangan antara spec dan UI aktual — spec yang stale, bukan crash aplikasi):

1. `should have navigation links` — spec mencari `nav a[href="#kategori"]` dst.; navbar aktual memakai `href="#"` + handler klik (`App.tsx:42-45`).
2. `should have search input` — strict-mode: ada dua `input.search-input` (hero + katalog dalam satu halaman beranda).
3. `should navigate to catalog page` — mengklik `a[href="#katalog"]`; tautan aktual tidak memiliki href tersebut.
4. `should filter products by category` — selector `button.category-pill` tidak cocok dengan markup aktual (tablist).
5. `should search products` — kemungkinan strict-mode dua input pencarian yang sama.
6. `should show DEMO badge` — strict-mode: locator `.demo-badge-large, .demo-notice` menyelesaikan ke 2 elemen.
7. `should show empty state for category without products` — premis salah: `/kategori/ai-automation` memiliki 2 produk demo sehingga empty state memang tidak tampil.

Masalah teknis lain:

| # | Masalah | Bukti / dampak |
|---|---|---|
| T-1 | **Bug pencarian hero**: query dari beranda (`/katalog?search=…`) tidak dibaca `CatalogPage` — pengguna kehilangan kata kunci (U-4). | `App.tsx:217` vs `CatalogPage` tanpa `useSearchParams` |
| T-2 | **Git: hanya 1 commit** (`e82c704 Initialize web application via create-cloudflare CLI`). Seluruh pekerjaan Fase 0–4 masih **uncommitted** (9 file modified, banyak untracked termasuk `docs/`, `src/components/`, `src/lib/`, `src/mocks/`). Risiko kehilangan kerja sangat tinggi. | `git status` / `git log` |
| T-3 | **CI belum terbukti**: workflow `.github/workflows/ci.yml` tidak pernah terverifikasi hijau (kode belum ter-commit sejak template awal). Langkah e2e CI menjalankan `vite preview` atas artefak `dist/` hasil plugin Cloudflare (`dist/client` + `dist/digital_toolbox`) yang belum tentu terlayani dengan benar oleh `vite preview`; job e2e juga memakai `npx tsc --noEmit` (root) yang berbeda dari `tsc -b` pada build. | `ci.yml:33, 116-119` |
| T-4 | **Referensi dokumen rusak**: `DECISION_LOG.md` root merujuk `docs/ROADMAP_IMPLEMENTASI_DIGITAL_TOOLBOX.md` yang tidak ada. | `Test-Path` = False |
| T-5 | **README root masih template Vite** ("React + TypeScript + Vite", "React Compiler"…), bukan dokumentasi proyek. | `README.md` headings |
| T-6 | **Dua `DECISION_LOG` dengan skema ID berbeda** (`docs/DECISION_LOG.md` D-01..D-15 vs root A-01..A-07/P-01..P-07) dan **dua README** (root template vs `docs/README.md`). Sumber kebenaran ganda yang bertentangan. | Isi kedua file |
| T-7 | **`.gitignore` belum mencakup artefak uji**: `test-results/` dan `playwright-report/` tidak terdaftar (klaim `TEST_RESULTS.md` "di-ignore git" tidak sesuai isi `.gitignore`). Artefak dari run audit ini kini ada di working tree sebagai untracked. | `.gitignore` (31 baris, tanpa entri tersebut) |
| T-8 | **File debris**: `install1.txt`/`install2.txt` berisi output npm ("added 5 packages…", "up to date…"); folder `scripts/` kosong. | Isi file |
| T-9 | **File generated besar di repo**: `worker-configuration.d.ts` hasil `wrangler types` (dikenal besar ±652 KB per `KNOWN_ISSUES.md` K-10 lama), sebagian besar tipe wildcard tak terpakai. | Arsip KNOWN_ISSUES lama |
| T-10 | **Penomoran fase bertentangan**: `docs/ROADMAP.md` memakai Fase 0–3 (Discovery, Foundation, Catalog & inquiry, Stabilization), sedangkan root `PROJECT_STATUS.md`/`DECISION_LOG.md` dan copy di dashboard admin memakai penomoran internal berbeda (Fase 1 UI, Fase 4 Admin, Fase 5 pesanan, Fase 6 rilis). | `docs/ROADMAP.md`, `AdminDashboard.tsx:90-92` |
| T-11 | **Kontrak API tidak sinkron dengan kode**: `docs/OPENAPI_CONTRACT.yaml` mendefinisikan `Product.category` sebagai objek `$ref Category`, sedangkan tipe kode memakai union string `ProductCategory`; kontrak juga mendeskripsikan order/download yang tidak ada di baseline MVP `docs/API_CONTRACT.md`. | `OPENAPI_CONTRACT.yaml:67-68`, `products.ts:22-41`, `client.ts:112-145` |
| T-12 | `KNOWN_ISSUES.md` sebagian usang: entri K-06/K-08/K-09 duplikat antar tabel dan beberapa pernyataan sudah tidak akurat (mis. "Tidak ada framework uji" padahal Vitest+Playwright sudah ada; "server lokal tidak berhasil dibuka" padahal kini terverifikasi berjalan). | `KNOWN_ISSUES.md:21,29,37` |
| T-13 | Ukuran bundle client 377 kB JS (gzip 116 kB) — masih wajar untuk SPA, dicatat sebagai baseline performa, bukan cacat. | Hasil build |

Tidak ditemukan error console kritis pada verifikasi browser sesi sebelumnya (home, katalog, login demo, dashboard, toggle, 404; desktop & 390px).

---

## 9. Risiko keamanan

| # | Risiko | Tingkat | Bukti / keterangan |
|---|---|---|---|
| S-1 | **Halaman login admin demo dan kredensialnya ikut terbawa ke bundle produksi.** `AdminLogin.tsx` mengimpor `DEMO_ADMIN_CREDENTIALS` (`admin@demo.local` / `admin-demo`) secara statis dari `src/lib/demoAdmin.ts`, dan route admin terdaftar tanpa guard build. Handler MSW memang tereliminasi dari build produksi, sehingga login demo di produksi akan selalu gagal — tetapi permukaan "/admin/login" terbuka dan kredensial demo tertulis di bundle. **Tidak boleh deploy build ini apa adanya sebelum halaman demo disembunyikan/doproteksi.** | Tinggi (pra-deploy) | `AdminLogin.tsx:4,91-95`; `main.tsx:16` (MSW dev-only) |
| S-2 | **Tidak ada autentikasi/otorisasi nyata.** "Sesi" admin adalah boolean di memori MSW (`demoAdminLoggedIn`) dan state React di browser. Ini simulasi yang jujur dan berlabel, tetapi bukan pengaman apa pun. Segala data admin nyata kelak wajib dilindungi di server/RLS (melanggar semangat FR-09/NFR-05 bila dibiarkan). | Tinggi (desain) | `mocks/handlers/admin.ts:19`, `AdminAuth.tsx` |
| S-3 | **Tidak ada secret privat di repo/frontend saat ini** — pencarian pola `api-key|secret|private-key|service_role|Bearer|sk-…` di `src/` hanya menghasilkan false-positive pada path SVG template. `.gitignore` sudah mengabaikan `.env*` dan `.dev.vars*`. | Positif | Grep audit; `.gitignore:27-31` |
| S-4 | `wrangler.jsonc` mengaktifkan `"upload_source_maps": true` — source map ter-upload ke Cloudflare saat deploy. Perlu kesadaran/disengaja sebelum produksi. | Rendah | `wrangler.jsonc:17` |
| S-5 | Tidak ada konfigurasi security headers (CSP, X-Content-Type-Options, Referrer-Policy, HSTS) — tidak ada file `_headers` di `public/` maupun header di `wrangler.jsonc`. | Sedang (pra-deploy) | Inventaris `public/` |
| S-6 | Tidak ada `.env.example` sehingga kontrak variabel env hanya hidup di `src/lib/env.ts` (`VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_APP_VERSION`). Risiko salah konfigurasi saat deploy, sekaligus nilai `VITE_*` apa pun akan terekspos ke browser secara desain Vite — harus dipastikan hanya variabel publik yang pernah diisi. | Sedang | Tidak ditemukan `.env*` (§3) |
| S-7 | Token sesi demo berupa string tetap `'demo-session-not-a-real-cookie'` di respons handler — tidak dipakai sebagai kredensial oleh kode lain, tetapi pola ini tidak boleh terbawa ke implementasi nyata. | Rendah | `admin.ts:40` |
| S-8 | CORS/cookie/CSRF belum relevan karena belum ada backend; ketentuan A-04 (HttpOnly, Secure, SameSite, CSRF) baru dapat dinilai setelah backend dipilih. | Info | `DECISION_LOG.md` root A-04 |
| S-9 | `fetchApi` melempar pesan error dari body respons apa adanya ke UI (`error.error`). Untuk API nyata, pesan tersebut harus dipastikan aman (tidak membocorkan stack/secret). | Rendah | `client.ts:50-52` |
| S-10 | Dependency: 4 kerentanan moderate (0 high/critical) per `npm audit`; CI belum menjalankan audit maupun secret scanning. | Rendah | §8 |

Tidak ditemukan: penyimpanan token di `localStorage` (0 penggunaan; sesi demo hanya memori — sesuai A-04), `service_role`/kunci privat di frontend, atau data pelanggan nyata di repo.

---

## 10. Perbandingan kondisi aktual dengan dokumentasi

Dokumentasi baseline di `docs/` menyatakan dirinya **PROPOSED/belum final** dan meminta audit sebelum stack dikunci. Audit menemukan implementasi telah bergerak mendahului finalisasi keputusan tersebut, dengan arah yang berbeda dari usulan baseline:

| Aspek | `docs/` baseline (status di dokumen) | Root `DECISION_LOG.md` (A-01..A-07) | Aktual di repo |
|---|---|---|---|
| Backend/database | Supabase PostgreSQL + Auth + Storage (D-02 **PROPOSED**) | API eksternal existing + MySQL eksternal (A-01/A-02, keputusan pengguna) | Tidak ada backend/DB; Worker stub |
| Auth | Supabase Auth + RLS + role di server (D-02, D-08 OPEN) | Session cookie existing, HttpOnly/Secure/SameSite/CSRF (A-04) | Simulasi demo MSW di browser |
| Model bisnis MVP | Katalog + **inquiry** dulu (D-05 PROPOSED); pembayaran ditunda (D-06 OPEN) | Marketplace order: keranjang, checkout, pembayaran transfer, unduhan (implisit dari OPENAPI draft) | Katalog demo statis; API client order ada tanpa UI/handler |
| Entitas data | `categories, products, product_plans, inquiries, inquiry_events, profiles` (konseptual) | Schema MySQL eksternal (belum diberikan) | Tipe `Product` demo lokal (`products.ts`) — bentuk berbeda dari keduanya |
| Hosting | Cloudflare Pages free tier (D-03 PROPOSED) | — | Konfigurasi Workers static assets siap; belum deploy |
| Framework test | (TEST_STRATEGY) | Vitest + Playwright (A-06) | Sudah terpasang; unit hijau, e2e spec stale (§8) |
| State/data | Supabase client/API per modul | TanStack Query (A-07) | TanStack Query terpasang; publik masih statis |
| Keputusan terkunci | D-13 (secret), D-14 (DB source of truth), D-15 (scope MVP) **LOCKED** | A-01..A-07 diterapkan | D-13 dipatuhi (tidak ada secret); D-14 belum berlaku (belum ada DB) |

Status keputusan `docs/DECISION_LOG.md`: hanya D-13, D-14, D-15 LOCKED; D-06 (pembayaran), D-08 (role), D-09 (currency) OPEN; sisanya PROPOSED. Tidak satu pun keputusan PROPOSED/OPEN di dokumen baseline yang boleh dianggap final tanpa persetujuan pemilik proyek (sesuai aturan Phase 2). Root `DECISION_LOG.md` juga mencatat P-01 s.d. P-07 yang masih menunggu pemilik proyek (URL API, akses backend, kontrak endpoint, schema MySQL, session cookie, storage Fase 10, secret manager) — semuanya masih terbuka dan konsisten dengan tidak adanya backend di repo.

Gap detail per dokumen dirinci pada **Daftar Gap** di bawah laporan ini (§13).

---

## 11. Rekomendasi perbaikan

Diurutkan dari yang paling mendesak. Semua bersifat rekomendasi — eksekusi menunggu persetujuan dan masuk backlog Phase 4.

1. **Commit & push pekerjaan yang ada** (T-2): ke
...[truncated]

## 12. Addendum audit bukti (2026-12-11) — landasan arsitektur & spesifikasi fitur

Addendum ini mencatat bukti aktual repo per 2026-12-11 untuk memisahkan fitur yang benar-benar ada dari demo, rancangan, dan kebutuhan eksternal. Klasifikasi per kelompok fitur, prioritas, dependensi, dan kriteria penerimaan ada di `FEATURE_MATRIX.md` ("Klasifikasi bukti audit"). Ringkasan:

| Kelas bukti | Contoh terverifikasi di repo | Bukti |
|---|---|---|
| Sudah ada & dibuktikan kode | Frontend publik+admin lengkap (rute, katalog slug, dialog Pesan/Konsultasi per `orderFlow`, admin CRUD produk/paket/kategori, workflow inquiry + CSV, SEO dasar); 12 kategori persis acuan pemilik (`src/data/products.ts` `CATEGORIES`) | Vitest 31 + Playwright Chromium 35 hijau |
| Hanya demo/mock | Seluruh perilaku data di atas berjalan di atas MSW in-memory bila Supabase belum dikonfigurasi (hilang saat reload) | `src/mocks/handlers/*`, `src/lib/demoAdmin.ts`; keadaan interim D-18 |
| Baru rancangan/dokumen | Order katalog langsung, Request Layanan + penawaran, pembayaran manual, fulfillment/storage/resi, notifikasi — tidak ada tabel/endpoint/fungsi yang berjalan; kode berjudul order hanya draft tak terpakai (`orderApi`/`downloadApi`) dan stub Worker `/api/*` → `{name:"Cloudflare"}` | `supabase/migrations/` hanya `0001–0005` (enam tabel MVP inquiry); `worker/index.ts` stub |
| Butuh eksternal | Project Supabase (migration belum di-push, `.env` belum ada, Edge Function belum deploy); provider/kredensial WA+email (D-20); akun Cloudflare + secret GitHub untuk staging; data rekening transfer manual | `docs/SUPABASE_SETUP_AND_VERIFICATION.md`; `FEATURE_MATRIX.md` §M |

**Konflik backend/database (eksplisit):** dokumen arsip root (`PROJECT_STATUS.md` A-01/A-02, `DECISION_LOG.md` root, `KNOWN_ISSUES.md`) menetapkan API eksternal + MySQL, tanpa implementasi kode apa pun. Dokumen kanonik + kode menetapkan Supabase (D-02; D-16 SUPERSEDED) yang belum terhubung ke project mana pun. Keduanya tidak diaktifkan bersamaan; tidak ada pergantian database/migration pada tahap dokumentasi ini. Implementasi order diblokir sampai backend dikonfirmasi ulang (D-29, `DECISION_LOG.md`).