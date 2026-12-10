# Changelog

Semua perubahan penting pada requirement, keputusan, data model, API, UI, dan deployment dicatat di sini.

## Unreleased
- Membuat baseline dokumentasi Digital Toolbox.
- Menetapkan usulan awal React/Vite + Supabase + Cloudflare Pages.
- Menetapkan MVP awal berupa katalog produk digital dan inquiry workflow.
- **Phase 1 (2026-12-11):** audit repository existing selesai — `AUDIT_REPORT.md` dibuat (kondisi aktual, gap G-01 s.d. G-26, risiko keamanan). Lint bersih, unit test 13/13, build lulus, e2e Chromium 10/17 (7 spec stale).
- **Phase 2 (2026-12-11):** finalisasi dokumentasi. Keputusan pemilik proyek: backend **Supabase** (D-02 LOCKED, menggantikan A-01/A-02 lama via D-16) dan model bisnis **katalog + inquiry-first** (D-05 LOCKED; order/pembayaran di luar MVP via D-17). D-01/D-03/D-04/D-07/D-11/D-12 disahkan LOCKED; D-06/D-08/D-09 tetap OPEN, D-10 tetap PROPOSED. `PROJECT_BRIEF.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `BRD_SRS.md`, `ROADMAP.md`, dan `BACKLOG.md` disesuaikan dengan kondisi hasil audit; penomoran fase `ROADMAP.md` dinyatakan kanonik.
