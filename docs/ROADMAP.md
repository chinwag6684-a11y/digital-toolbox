# Roadmap & Delivery Gates

## Fase 0 — Discovery dan fondasi
Output: brief, kebutuhan, arsitektur, data model, UI blueprint, keputusan, risk register, instruksi agent.
Gate: kebutuhan MVP dan keputusan kritis disetujui.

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
