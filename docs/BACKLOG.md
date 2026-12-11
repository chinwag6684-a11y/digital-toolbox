# Backlog Implementasi — Digital Toolbox (Phase 4)

Disusun 2026-12-11 dari `AUDIT_REPORT.md` (gap G-01..G-26) dan spesifikasi Phase 3. Satu task per iterasi: task berikutnya hanya dimulai setelah acceptance criteria task aktif diperiksa (lint + test + build + bukti browser bila relevan). Keputusan yang mengunci backlog: D-02 Supabase, D-05 inquiry-first, D-08 Admin-only MVP, D-09 IDR, D-10 UTC/Asia-Jakarta. **Blocker eksternal tunggal:** pembuatan project Supabase membutuhkan akun pemilik proyek — semua task yang bergantung padanya ditandai demikian dan tidak diklaim selesai sebelum project tersedia.

## IMP-01 — Perbaikan UI hasil audit (quick wins)

- **Tujuan:** Menghapus bug pencarian hero dan pelanggaran UI dasar sebelum fitur baru dibangun.
- **Referensi:** AUDIT U-1..U-5, U-8; `UI_BLUEPRINT.md` §2, §8, §9; F-01.
- **Dependency:** Tidak ada.
- **File:** `src/App.tsx` (hero search membaca `?search=`; navbar tanpa tombol Masuk/Daftar; footer hanya tautan nyata; badge/klaim berlebih dihapus), `src/index.css` (`:focus-visible` global), `src/components/ProductDetail.tsx` (tombol mati diganti CTA inquiry pada IMP-06).
- **Scope:** Perilaku saja, tanpa perubahan desain menyeluruh.
- **Acceptance criteria:** Kata kunci hero tampil di katalog; fokus keyboard terlihat; tidak ada tombol/link mati; tidak ada klaim "Terpercaya"/pembayaran yang belum ada.
- **Test:** lint, unit, build, e2e Chromium terdampak.
- **Risiko:** Rendah.

## IMP-02 — Environment & Supabase client

- **Tujuan:** Fondasi konfigurasi Supabase yang aman dan tervalidasi.
- **Referensi:** DT-003; `ARCHITECTURE.md` §2; `API_CONTRACT.md` §2; AUDIT S-6.
- **Dependency:** — (paket `@supabase/supabase-js` ditambahkan pada task ini).
- **File:** `.env.example` (baru), `src/lib/env.ts` (+ test), `src/lib/supabase/client.ts` (baru, env-gated: tanpa env, client bernilai null dan aplikasi tetap berjalan sebagai demo).
- **Scope:** Hanya variabel publik (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) di frontend; pertahankan nama lama pada warning dev selama transisi.
- **Acceptance criteria:** `.env.example` tanpa nilai rahasia; build produksi tanpa env Supabase tidak crash; env tidak valid menghasilkan error yang jelas di production.
- **Test:** unit env, lint, build.
- **Risiko:** Sedang (perubahan nama env menyentuh MSW fallback) — mitigasi: pertahankan perilaku demo saat env kosong.

## IMP-03 — Migration database awal

- **Tujuan:** Schema, constraint, trigger, indeks, dan RLS sesuai spesifikasi.
- **Referensi:** `DATABASE_SPECIFICATION.md`, `ERD.md`, `SECURITY_MATRIX.md`; DT-004, DT-005.
- **Dependency:** File SQL dapat ditulis tanpa project; **penerapan membutuhkan project Supabase (blocker eksternal)**.
- **File:** `supabase/migrations/0001_init.sql` s.d. `0004_policies.sql`, `supabase/config.toml` minimal.
- **Acceptance criteria:** File migration merepresentasikan §2–§6 DATABASE_SPECIFICATION persis (datius: tidak ada tabel tambahan); setelah project tersedia: migration jalan bersih di project dev dan uji akses negatif TC-15..TC-19 lolos.
- **Test:** Sebelum project tersedia: review statis antar-dokumen. Sesudahnya: TC-15..TC-19.
- **Risiko:** Tinggi bila RLS salah (R-03) — karena itu policy ditulis konservatif (tolak secara default) dan divalidasi dengan uji negatif.

## IMP-04 — Edge Function `create-inquiry`

- **Tujuan:** Satu-satunya jalur tulis publik, dengan validasi server, anti-spam, rate limit, deduplikasi.
- **Referensi:** `API_CONTRACT.md` §2.4/§5; F-03 (TC-09..TC-14).
- **Dependency:** IMP-03 (schema); deploy membutuhkan project (blocker eksternal).
- **File:** `supabase/functions/create-inquiry/index.ts`.
- **Acceptance criteria:** Kontrak §2.4 terpenuhi persis (honeypot, verifikasi produk/paket published, reference code server, format error); service role hanya di sisi server.
- **Test:** Unit test logika murni yang dapat dipisah; integration test setelah deploy ke project.
- **Risiko:** Sedang — kesalahan validasi server berarti inquiry hilang/spam masuk; mitigasikan dengan tulis-sesudah-validasi dan tanpa log PII.

## IMP-05 — Katalog publik berbasis Supabase + route slug

- **Tujuan:** Katalog/detail membaca database; URL memakai slug.
- **Referensi:** `UI_BLUEPRINT.md` §1–§4; F-01, F-02 (TC-01..TC-08).
- **Dependency:** IMP-02, IMP-03 **teraplikasi** (blocker eksternal untuk penyelesaian).
- **File:** `src/lib/catalog/catalog.ts`, `src/lib/catalog/hooks.ts`, `src/data/products.ts` (helper slug/harga), komponen katalog/detail, `src/App.tsx` routes.
- **Scope:** Hooks Supabase bila env terisi; fallback demo dipertahankan hanya untuk development lokal tanpa env. Halaman tetap menangani loading/empty/error.
- **Acceptance criteria:** Hanya produk published tampil; detail by slug; custom_quote bukan Rp0; tanpa overflow 390px.
- **Test:** e2e desktop+mobile terhadap data project dev.
- **Risiko:** Sedang — perubahan route memengaruhi tautan lama; mitigasi redirect slug demo → slug nyata bila diperlukan.

## IMP-06 — Form inquiry publik

- **Tujuan:** Pengunjung mengirim inquiry dari detail produk dan seksi Kontak, menerima reference code.
- **Referensi:** `UI_BLUEPRINT.md` §5; F-03.
- **Dependency:** IMP-04 (kontrak). Untuk demo lokal: handler MSW `POST /api/v1/inquiries` meniru kontrak yang sama (dibatasi dev).
- **File:** `src/components/InquiryForm.tsx` (+ CSS), `src/components/ProductDetail.tsx`, `src/App.tsx` (seksi Kontak), `src/mocks/handlers/inquiries.ts` (baru, dev), `src/lib/api/client.ts` (`createInquiry`).
- **Acceptance criteria:** Validasi per field berbahasa Indonesia; loading/disabled; sukses menampilkan reference code; error server ditampilkan aman; dobel submit tidak membuat inquiry ganda pada mode demo.
- **Test:** e2e alur submit demo; unit validasi form.
- **Risiko:** Sedang — formulir adalah permukaan PII pertama; tanpa penyimpanan sebelum validasi lulus.

## IMP-07 — Admin nyata: Supabase Auth + sembunyikan demo dari produksi

- **Tujuan:** Admin login nyata; halaman/kredensial demo tidak pernah terdeploy.
- **Referensi:** `SECURITY_MATRIX.md`; F-04 (TC-15..TC-19); AUDIT S-1/S-2.
- **Dependency:** IMP-02, IMP-03 teraplikasi (blocker eksternal untuk auth nyata). Bagian "sembunyikan demo" dapat dikerjakan segera.
- **File:** `src/components/admin/*`, `src/lib/auth/adminAuth.ts`, `src/App.tsx` (guard `import.meta.env.DEV` untuk rute/komponen demo), `src/lib/supabase/client.ts`.
- **Acceptance criteria:** Di build produksi tidak ada string kredensial demo dan rute demo tidak terdaftar; dengan env Supabase, login memakai Supabase Auth dan RLS menolak non-admin.
- **Test:** build + inspeksi bundle; e2e auth setelah project.
- **Risiko:** Tinggi bila demo bocor ke produksi — dijaga guard build + TC-19.

## IMP-08 — Admin CRUD produk, paket, kategori

- **Tujuan:** Admin mengelola katalog nyata (create/edit/arsip, paket, urutan kategori).
- **Referensi:** `UI_BLUEPRINT.md` §4; F-05, F-06 (TC-20..TC-26).
- **Dependency:** IMP-07.
- **File:** `src/components/admin/AdminProducts.tsx` (form), `AdminCategories.tsx` (baru), hooks admin.
- **Acceptance criteria:** Sesuai F-05/F-06 termasuk slug unik, validasi harga custom_quote, dan penolakan hapus kategori berisi.
- **Test:** e2e admin terhadap project dev; uji negatif role.
- **Risiko:** Sedang.
- **Status 2026-12-11:** **Dilaksanakan (kode + demo MSW); verifikasi Supabase nyata menunggu project.** Halaman Produk kini memiliki form Tambah/Ubah produk (dialog) dengan editor paket (nama, tipe billing, harga — `custom_quote` tanpa harga, fitur per baris), validasi slug/nama/harga, status draft/published/archived, dan featured; kategori dikelola di `/admin/kategori` (buat + aktif/nonaktif; kategori tidak dihapus permanen dari UI dan penonaktifan kategori yang masih berisi produk ditolak dengan pesan jelas). Jalur Supabase memakai tabel `products`/`product_plans`/`categories` dengan RLS admin; jalur demo memakai handler MSW `/admin/products` dan `/admin/categories` (in-memory sesi dev). Belum diuji: CRUD terhadap project Supabase nyata dan seed katalog produksi (belum ada `seed.sql`).

## IMP-09 — Admin workflow inquiry & dashboard nyata

- **Tujuan:** Admin menindaklanjuti inquiry end-to-end (status, penugasan, catatan, riwayat, hitungan dashboard).
- **Referensi:** F-07, F-08 (TC-27..TC-33); `API_CONTRACT.md` §2.3.
- **Dependency:** IMP-04 (data), IMP-07.
- **File:** `src/components/admin/AdminInquiries.tsx` (baru), `AdminDashboard.tsx`, hooks.
- **Acceptance criteria:** Alur status tercatat sebagai event beraktor; dashboard akurat; PII hanya untuk role berhak.
- **Test:** e2e alur pengunjung→inquiry→status berubah (TEST_STRATEGY §1).
- **Risiko:** Sedang (privasi data kontak).
- **Status 2026-12-11:** **Dilaksanakan (kode + demo MSW); verifikasi Supabase nyata menunggu project.** UI `/admin/inquiry` (daftar/filter/cari, panel detail, ubah status, tugaskan, catatan, riwayat WIB) dan dashboard nyata (statistik + permintaan terbaru) berjalan penuh di mode demo. Jalur Supabase memakai `inquiries`/`inquiry_events` + RPC `admin_update_inquiry` (migration `0005_inquiry_workflow.sql`, catatan dititipkan lewat setting `app.inquiry_note`). Belum diuji: penerapan `0005`, RLS/RPC nyata, akurasi PII dengan Supabase Auth.

## IMP-10 — Perbaikan e2e spec & QA penuh

- **Tujuan:** Suite e2e hijau dan mencerminkan UI aktual; skenario keamanan teruji.
- **Referensi:** AUDIT T-3; F-01..F-08 lintas fitur; TEST_STRATEGY §2.
- **Dependency:** IMP-01 (UI), berikutnya IMP-05..IMP-09 untuk cakupan penuh.
- **File:** `e2e/app.spec.ts` (+ spec admin/inquiry baru).
- **Acceptance criteria:** `npx playwright test --project=chromium` hijau; tidak ada `networkidle` rapuh untuk alur data; cakupan TC yang dapat dijalankan tanpa project (UI) lolos, sisanya ditandai menunggu project.
- **Risiko:** Rendah-sedang (test rapuh bila bergantung timing server dev).

## IMP-11 — Staging deployment & smoke test

- **Tujuan:** Aplikasi + Supabase staging terhubung; blueprint runbook dijalankan (build, env, RLS check, smoke, rollback tercatat).
- **Referensi:** `DEPLOYMENT_RUNBOOK.md`; DT-012; Fase 3 roadmap.
- **Dependency:** IMP-05..IMP-10 + **project Supabase & akun Cloudflare pemilik proyek (blocker eksternal)**.
- **Acceptance criteria:** Smoke test DESIGN runbook §5 lulus di staging; tidak ada secret pada bundle/log; prosedur rollback tertulis telah dicoba pada deploy staging.
- **Risiko:** Tinggi bila langsung production — karena itu hanya staging; production deployment tetap memerlukan persetujuan eksplisit terpisah (aturan B.14 tidak digantikan delegasi umum).
- **Status 2026-12-11:** **Persiapan di repo selesai; eksekusi staging menunggu project Supabase + akun Cloudflare pemilik.** `docs/DEPLOYMENT_RUNBOOK.md` diperbarui dengan fakta aktual (`wrangler deploy` Worker+aset, `VITE_*` tertanam saat build wajib rebuild, rollback `wrangler rollback`/redeploy commit sebelumnya, export CSV admin sebagai cadangan). GitHub Actions tersedia: `ci.yml` (lint+test+build+e2e Chromium pada push/PR) dan `deploy-staging.yml` (`workflow_dispatch` manual; secret `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` diisi pemilik di Settings repo). Smoke test staging dan uji rollback nyata belum dijalankan.

## Urutan eksekusi dan status

| Urutan | Task | Status per 2026-12-11 |
|---|---|---|
| 1 | IMP-01 UI fixes | Dilaksanakan pada iterasi Phase 5 berjalan |
| 2 | IMP-02 Env + client | Dilaksanakan pada iterasi Phase 5 berjalan |
| 3 | IMP-03 Migration (file) | Dilaksanakan (file); penerapan menunggu project |
| 4 | IMP-04 Edge Function (kode) | Dilaksanakan (kode); deploy menunggu project |
| 5 | IMP-06 Form inquiry | Dilaksanakan (UI + demo handler) |
| 6 | IMP-07 (auth Supabase + demo-guard) | Dilaksanakan (kode); uji auth/RLS nyata menunggu project |
| 7 | IMP-10 e2e UI | Dilaksanakan untuk cakupan UI aktual (35/35 Chromium) |
| 8 | IMP-05 (adapter + slug) | Dilaksanakan (kode); verifikasi terhadap data Supabase menunggu project |
| 9 | IMP-08 (CRUD produk/paket/kategori) | Dilaksanakan (kode + demo MSW); verifikasi Supabase nyata menunggu project |
| 10 | IMP-09 workflow inquiry | Dilaksanakan (demo MSW + jalur Supabase); uji Supabase nyata menunggu project |
| 11 | IMP-11 Staging | Persiapan repo selesai (CI + workflow staging + runbook); eksekusi menunggu project + akun hosting pemilik |

DT-001 dan DT-002 selesai pada Phase 1–2; DT-003 selesai melalui IMP-02; DT-004 = IMP-03; DT-005 = IMP-03+IMP-11 verifikasi; DT-006/DT-007/DT-008 = IMP-05; DT-009 = IMP-06; DT-010 = IMP-08; DT-011 = IMP-09; DT-012 = IMP-10+IMP-11.

## Future — Alur beli per kategori (requirement captured 2026-12-11)

**Status: scope MVP yang disetujui (D-22, terkunci 2026-12-11) namun belum diimplementasikan.** Detail lengkap: `docs/ORDER_FLOWS_BY_CATEGORY.md`. D-05/D-17 telah SUPERSEDED oleh D-22/D-25/D-26/D-27; fondasi inquiry pada IMP-01..IMP-11 di atas tetap merupakan kode yang sudah berjalan (demo; jalur Supabase menunggu project). D-20 (provider WhatsApp) dan D-24 (akses status tamu) tetap terbuka; rincian eksekusi pada Tahap 1–10 `ROADMAP.md`.

| ID | Task | Bergantung pada |
|---|---|---|
| IMP-12 | Skema `orders`, `order_events`, `order_files`, `order_notifications` + RLS + Edge Function `create-order` | D-22, project Supabase |
| IMP-13 | Intake form dinamis per `orderFlow`: ebook (data pembeli → link) vs undangan (wizard varian/desain/bahan/foto/data acara) vs brief proyek | IMP-12 |
| IMP-14 | Unggah berkas privat + signed URL unduhan (D-21) | IMP-12 |
| IMP-15 | Notifikasi WA + email, template, retry, consent (D-20) | IMP-12 |
| IMP-16 | Admin order queue: status, resi, tanggal paling lambat, kirim ulang notifikasi | IMP-12..IMP-15 |
| IMP-17 | E2E alur beli per kategori + security/privacy review | semua di atas |
