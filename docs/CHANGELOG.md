# Changelog

Semua perubahan penting pada requirement, keputusan, data model, API, UI, dan deployment dicatat di sini.

## Unreleased
- Membuat baseline dokumentasi Digital Toolbox.
- Menetapkan usulan awal React/Vite + Supabase + Cloudflare Pages.
- Menetapkan MVP awal berupa katalog produk digital dan inquiry workflow.
- **Phase 1 (2026-12-11):** audit repository existing selesai — `AUDIT_REPORT.md` dibuat (kondisi aktual, gap G-01 s.d. G-26, risiko keamanan). Lint bersih, unit test 13/13, build lulus, e2e Chromium 10/17 (7 spec stale).
- **Phase 2 (2026-12-11):** finalisasi dokumentasi. Keputusan pemilik proyek: backend **Supabase** (D-02 LOCKED, menggantikan A-01/A-02 lama via D-16) dan model bisnis **katalog + inquiry-first** (D-05 LOCKED; order/pembayaran di luar MVP via D-17). D-01/D-03/D-04/D-07/D-11/D-12 disahkan LOCKED; D-06/D-08/D-09 tetap OPEN, D-10 tetap PROPOSED. `PROJECT_BRIEF.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `BRD_SRS.md`,   `ROADMAP.md`, dan `BACKLOG.md` disesuaikan dengan kondisi hasil audit; penomoran fase `ROADMAP.md` dinyatakan kanonik.
- **Phase 3 (2026-12-11):** spesifikasi teknis final dibuat — `ERD.md`, `DATABASE_SPECIFICATION.md` (6 tabel, constraint, indeks, RLS, migration plan), `API_CONTRACT.md` final (PostgREST + Edge Function `create-inquiry`, kontrak error, anti-spam/rate-limit/dedupe), `UI_BLUEPRINT.md` final (sitemap slug, halaman, state, form inquiry, aksesibilitas), `SECURITY_MATRIX.md` (peran operator/customer menunggu D-08), dan `ACCEPTANCE_CRITERIA.md` (F-01 s.d. F-08, TC-01 s.d. TC-33). Draft `OPENAPI_CONTRACT.yaml` dinyatakan future/out-of-MVP (D-17).
- **Phase 4 (2026-12-11):** backlog implementasi detail disusun (`BACKLOG.md` IMP-01 s.d. IMP-11). Atas delegasi pemilik proyek, D-08 dikunci Admin-only untuk MVP, D-09 dikunci IDR, D-10 dikunci UTC/Asia-Jakarta.
- **Phase 5 batch 1 (2026-12-11):** IMP-01 (perbaikan pencarian hero, `:focus-visible` global, penghapusan tombol/link mati dan klaim berlebih), IMP-02 (`.env.example`, variabel Supabase di `env.ts`, `src/lib/supabase/client.ts` env-gated, paket `@supabase/supabase-js`), IMP-03/IMP-04 (file migration `supabase/migrations/0001–0004` + `supabase/functions/create-inquiry` — belum diterapkan/di-deploy menunggu project Supabase), IMP-06 (form inquiry publik + handler demo MSW dengan reference code), IMP-07 parsial (rute & kredensial demo admin dieliminasi dari build produksi, terverifikasi), IMP-10 parsial (e2e Chromium 21/21). IMP-05/IMP-08/IMP-09/IMP-11 menunggu project Supabase.
