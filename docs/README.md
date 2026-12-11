# Digital Toolbox — Project Documentation

Dokumentasi ini adalah sumber acuan proyek (source of truth) untuk analisis, desain, implementasi, pengujian, dan deployment Digital Toolbox.

## Aturan utama
1. Baca `PROJECT_BRIEF.md`, `DECISION_LOG.md`, `ARCHITECTURE.md`, dan `AGENT_INSTRUCTIONS.md` sebelum mengubah kode.
2. Jika implementasi bertentangan dengan dokumen, hentikan perubahan dan ajukan pembaruan keputusan terlebih dahulu.
3. Jangan mengarang kebutuhan, tabel, endpoint, status, atau aturan bisnis yang belum disepakati.
4. Setiap perubahan penting harus memperbarui dokumentasi terkait.
5. Fitur tidak dianggap selesai hanya karena UI tampil. Harus ada validasi, penyimpanan data yang benar, pengujian, dan acceptance criteria yang lulus.

## Dokumen
- `PROJECT_BRIEF.md` — visi, tujuan, pengguna, masalah, ruang lingkup.
- `BRD_SRS.md` — kebutuhan bisnis dan kebutuhan sistem.
- `ARCHITECTURE.md` — arsitektur aplikasi dan deployment.
- `DATA_MODEL.md` — entitas dan aturan data tingkat awal.
- `API_CONTRACT.md` — standar dan kontrak API/integrasi.
- `UI_BLUEPRINT.md` — navigasi, halaman, komponen, dan state UI.
- `DECISION_LOG.md` — keputusan teknis/bisnis dan statusnya.
- `ROADMAP.md` — fase, prioritas, dan gate.
- `BACKLOG.md` — pekerjaan terurut dengan acceptance criteria.
- `TEST_STRATEGY.md` — strategi QA dan definisi selesai.
- `SECURITY_PRIVACY.md` — keamanan, privasi, dan pengelolaan secret.
- `DEPLOYMENT_RUNBOOK.md` — build, deploy, rollback, backup, pemulihan.
- `AGENT_INSTRUCTIONS.md` — kontrak kerja CodeGeeX/coding agent.
- `RISK_REGISTER.md` — risiko dan mitigasi.
- `CHANGELOG.md` — catatan perubahan proyek.
- `AUDIT_REPORT.md` — hasil audit repository Phase 1 (kondisi aktual, gap, risiko) beserta tanggal auditnya.
- `SUPABASE_SETUP_AND_VERIFICATION.md` — prosedur menerapkan migration `0001–0005`, deploy Edge Function, dan verifikasi RLS pada project Supabase nyata (menunggu project pemilik).
- `FEATURE_MATRIX.md` — matriks fitur frontend/backend per modul (storefront, dialog form, admin, database/RLS, Edge Function, auth, data layer, demo MSW, DevOps, future) dengan status bukti per fitur dan urutan langkah berikutnya.
- `DIGITALBOX_BACKEND_AUDIT.md` — audit Langkah 1 terhadap Master Prompt Backend DigitalBox: teknologi, struktur backend, modul tersedia/belum, gap 20 modul, konflik keputusan (K1–K7), dan rencana bertahap Phase 1–5 (belum diimplementasikan).
- `ORDER_FLOWS_BY_CATEGORY.md` — requirement alur beli per kategori produk (scope MVP disetujui D-22/D-25/D-27; belum diimplementasikan).
- `ERD.md` — diagram relasi entitas Mermaid (Phase 3).
- `DATABASE_SPECIFICATION.md` — spesifikasi tabel, kolom, constraint, indeks, RLS, dan migration plan (Phase 3).
- `SECURITY_MATRIX.md` — matriks hak akses per peran (Phase 3; D-08 terkunci Admin-only untuk MVP).
- `ACCEPTANCE_CRITERIA.md` — acceptance criteria dan test case per fitur MVP (Phase 3).

## Status dokumen
Dokumen ini adalah **baseline yang difinalisasi pada Phase 2 (2026-12-11)** berdasarkan audit dan keputusan pemilik proyek. Keputusan yang masih `OPEN`/`PROPOSED` (saat ini D-06, D-08, D-09, D-10 di `DECISION_LOG.md`) wajib diputuskan sebelum fitur terkait diimplementasikan. Dokumen kerja lama di root repo (`PROJECT_STATUS.md`, `DECISION_LOG.md`, `KNOWN_ISSUES.md`, `TEST_RESULTS.md`) adalah arsip historis Fase 0–4 awal dan bukan sumber acuan aktif apabila bertentangan dengan folder ini.
