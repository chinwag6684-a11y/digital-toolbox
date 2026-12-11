# Roadmap & Delivery Gates

**Kanonik sejak Phase 2 (2026-12-11):** penomoran fase pada dokumen ini adalah acuan tunggal. Dokumen kerja lama di root repo (`PROJECT_STATUS.md`, `DECISION_LOG.md`, `KNOWN_ISSUES.md`) memakai penomoran fase internal yang berbeda dan kini berstatus arsip historis — jangan dipakai untuk gating.

**Status per fase berdasarkan audit Phase 1:**

| Fase | Status |
|---|---|
| Fase 0 — Discovery dan fondasi | ✅ Selesai (baseline docs + `AUDIT_REPORT.md` + finalisasi keputusan Phase 2; D-06 tetap OPEN tidak menghalangi MVP) |
| Fase 1 — Foundation | 🟡 Kode selesai; gate belum lulus — migration `0001–0005`, RLS, Supabase client, dan Edge Function `create-inquiry` tertulis & teruji lokal (demo MSW), tetapi **belum diterapkan ke project Supabase** (menunggu pemilik membuat project, lihat `SUPABASE_SETUP_AND_VERIFICATION.md`) |
| Fase 2 — Catalog & inquiry | 🟡 Kode selesai; gate belum lulus — katalog slug, dialog form per kategori (Pesan/Konsultasi), admin CRUD produk/paket/kategori, workflow inquiry, dashboard, dan export CSV berjalan penuh di demo dan jalur Supabase ditulis; **alur end-to-end terhadap Supabase nyata belum teruji** |
| Fase 3 — Stabilization & launch | 🟡 Persiapan di repo selesai; gate belum lulus — QA responsif/aksesibilitas dasar dan e2e hijau, SEO dasar (meta + Open Graph), CI GitHub Actions, workflow staging Cloudflare (manual), runbook dengan rollback kini tersedia; **staging/deploy nyata menunggu project Supabase + akun Cloudflare pemilik** |

**Update status 2026-12-11 (Phase 5 batch 1–4 + IMP-08 + Fase 3 prep):** seluruh pekerjaan yang dapat diselesaikan dari dalam repo telah dikerjakan (IMP-01 s.d. IMP-10 selesai pada level kode/demo; IMP-11 selesai pada level persiapan). Satu-satunya pekerjaan tersisa adalah langkah eksternal milik pemilik proyek: membuat project Supabase, menerapkan migration, mengisi katalog awal, membuat admin pertama, men-deploy Edge Function, lalu menjalankan workflow staging — semuanya terdokumentasi langkah demi langkah di `docs/SUPABASE_SETUP_AND_VERIFICATION.md` §1–§9 dan `docs/DEPLOYMENT_RUNBOOK.md`. Gate fase dinyatakan lulus hanya setelah langkah eksternal itu dijalankan dan diverifikasi (TC-15..TC-19, TC-27..TC-33, smoke staging).

## Fase 0 — Discovery dan fondasi
Output: brief, kebutuhan, arsitektur, data model, UI blueprint, keputusan, risk register, instruksi agent, laporan audit.
Gate: kebutuhan MVP dan keputusan kritis disetujui. **Terpenuhi 2026-12-11** dengan keputusan terbuka D-06 (pembayaran), D-08 (role), D-09 (currency) yang tidak menghalangi Fase 1–2 inquiry-first.

## Fase 1 — Foundation
- Audit repository dan dependency.
- Rapikan struktur tanpa merusak desain yang sudah ada.
- Konfigurasi environment.
- Hubungkan Supabase.
- Buat migration awal, RLS, seed data.
- Buat layout publik dan admin shell.
Gate: build berhasil, koneksi database aman, RLS diuji, tidak ada secret bocor.

## Fase 2 — Catalog & inquiry
- Kategori dan produk.
- Halaman katalog dan detail.
- Form inquiry dengan validasi server.
- Admin CRUD dan pengelolaan inquiry.
Gate: alur pengunjung → inquiry → admin tindak lanjut berhasil end-to-end.

## Fase 3 — Stabilization & launch
- QA responsif, aksesibilitas, keamanan, performa dasar.
- SEO dasar dan analytics yang sesuai privasi.
- Backup/export dan prosedur restore.
- Deployment Cloudflare Pages dan domain/subdomain.
Gate: smoke test produksi lulus, RLS dan role matrix lulus, runbook tersedia.

## Fase lanjutan (belum dijadwalkan)
Customer portal, pembayaran, subscription, invoice, notifikasi WhatsApp/email, integrasi industri, multi-tenant, analytics lanjutan.

## Aturan fase
Fase berikutnya tidak dimulai sebelum gate fase sebelumnya lulus. Jika waktu/biaya terbatas, kurangi fitur non-esensial, bukan keamanan atau integritas data.
