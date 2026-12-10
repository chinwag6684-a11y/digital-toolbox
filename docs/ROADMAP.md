# Roadmap & Delivery Gates

**Kanonik sejak Phase 2 (2026-12-11):** penomoran fase pada dokumen ini adalah acuan tunggal. Dokumen kerja lama di root repo (`PROJECT_STATUS.md`, `DECISION_LOG.md`, `KNOWN_ISSUES.md`) memakai penomoran fase internal yang berbeda dan kini berstatus arsip historis — jangan dipakai untuk gating.

**Status per fase berdasarkan audit Phase 1:**

| Fase | Status |
|---|---|
| Fase 0 — Discovery dan fondasi | ✅ Selesai (baseline docs + `AUDIT_REPORT.md` + finalisasi keputusan Phase 2; D-06/D-08/D-09 tetap OPEN tercatat) |
| Fase 1 — Foundation | 🟡 Sebagian — audit selesai, struktur dipertahankan, env helper ada; Supabase, migration awal, RLS, seed **belum** |
| Fase 2 — Catalog & inquiry | ⚪ Belum dimulai resmi — katalog demo statis ada sebagai prototipe; inquiry end-to-end belum ada |
| Fase 3 — Stabilization & launch | ⚪ Belum dimulai |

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
