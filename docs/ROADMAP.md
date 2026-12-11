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

## Tahapan implementasi order & Request Layanan (2026-12-11)

Tahapan berikut adalah rencana kerja untuk kebutuhan aktif pemilik proyek (Alur A order katalog langsung; Alur B Request Layanan; pembayaran manual). Tahapan ini **berada setelah** fondasi MVP inquiry-first di atas dan hanya dimulai setelah keputusan penguncinya diputus. Setiap tahap memiliki gate — tahap berikutnya tidak dimulai sebelum gate tahap sebelumnya lulus.

| Tahap | Isi pekerjaan | Gate (kriteria lulus) | Blocker / keputusan yang harus selesai dulu |
|---|---|---|---|
| 1. Fondasi | Konfirmasi backend/database fase order (D-29); buat project; terapkan migration existing `0001–0005`; deploy `create-inquiry`; buat admin pertama; isi katalog awal | TC-15..TC-19 lulus terhadap project nyata; katalog `published` tampil; inquiry demo→nyata mengalir | Akun Supabase pemilik (eksternal); D-29 terputus |
| 2. Order katalog | Spesifikasi final order (snapshot, status terpisah, intake per produk) → migration baru + RLS → Edge Function buat order (harga server, idempotency, dedupe, rate limit) → form katalog + ringkasan persetujuan → halaman sukses/kode order | Order katalog tercipta dengan snapshot benar; harga tidak dapat diubah klien; double-submit tidak membuat order ganda; order lama tidak berubah saat katalog berubah | D-25, D-28, supersede D-17, D-24 (akses tamu) |
| 3. Request Layanan | Entitas request + penawaran (bukan reuse inquiry generik); form per kategori (12) dengan nomor referensi; alur tinjau admin → kirim penawaran → persetujuan pelanggan → konversi ke order | Request bernomor tanpa tagihan; hanya penawaran `approved` yang melahirkan order; penolakan/kedaluwarsa tidak melahirkan order | D-26; dependensi Tahap 2 (konversi memakai order) |
| 4. Pembayaran manual | Instruksi transfer per order; pencatatan klaim pelanggan (kode order via WA); aksi verifikasi admin dengan audit; status bayar terpisah | Tidak ada jalur (klik/WA/AI) yang melunaskan; `verified` hanya oleh admin teraudit; nominal salah ditolak/ditandai | D-27 + data rekening operasional pemilik |
| 5. Fulfillment | Storage privat + signed URL; unggah berkas pelanggan; unduh hasil berumur terbatas + kirim ulang; (bila ada) pratinjau cetak, produksi, resi | Tidak ada URL publik permanen; kedaluwarsa dapat diterbitkan ulang; resi tercatat; status kerja & kirim independen | D-21 (mekanisme unduhan), D-23 (SLA) |
| 6. Admin order/request | Antrean order & request, filter per dimensi status, detail snapshot + berkas + pembayaran, verifikasi, resi, kirim ulang notifikasi | Admin menyelesaikan satu order dan satu request→order penuh di UI; semua perubahan teraudit | Tahap 2–5 |
| 7. Notifikasi | Provider WA + email; templat per event; consent & opt-out; retry terbatas; secret hanya server | Event penting terkirim ke WA+email uji; kegagalan provider tidak mengubah status bisnis; tidak ada PII di log | D-20 + kredensial/provider pemilik |
| 8. Pengujian lokal | Unit + e2e Alur A/B, uji negatif RLS/role/path pembayaran, uji duplikasi & rate limit, regresi inquiry lama | Seluruh suite hijau lokal; skenario OF-01..OF-16 (`ORDER_FLOWS_BY_CATEGORY.md`) terpetakan ke test | Tahap 2–7 |
| 9. Staging | Deploy staging (Supabase staging + Cloudflare), isi katalog uji, smoke runbook §5, uji rollback | Smoke lulus; rollback teruji; tidak ada secret di bundle/log | Akun Cloudflare + secret repo pemilik |
| 10. Production | Persetujuan eksplisit terpisah; backup/export teruji; monitoring & prosedur insiden; custom domain bila siap | Checklist produksi pada runbook lulus; pemilik menyetujui go-live secara eksplisit | Persetujuan eksplisit pemilik (tidak digantikan delegasi umum) |

Catatan: gateway pembayaran online tetap **di luar** tahapan ini (D-06, tahap pengembangan berikutnya setelah manual MVP terbukti). AI tidak termasuk sebagai aktor penetap status pada tahapan mana pun.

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
