# Roadmap & Delivery Gates

**Kanonik sejak Phase 2 (2026-12-11):** penomoran fase pada dokumen ini adalah acuan tunggal. Dokumen kerja lama di root repo (`PROJECT_STATUS.md`, `DECISION_LOG.md`, `KNOWN_ISSUES.md`) memakai penomoran fase internal yang berbeda dan kini berstatus arsip historis — jangan dipakai untuk gating.

**Backend produksi:** Express + MySQL tunggal (D-02 di-override ke MySQL, D-29 LOCKED MySQL saja). Supabase diarsipkan sebagai riwayat; instruksi Supabase tidak berlaku untuk produksi.

**Status per fase:**

| Fase | Status |
|---|---|
| Fase 0 — Discovery dan fondasi | ✅ Selesai (baseline docs + `AUDIT_REPORT.md` + finalisasi keputusan Phase 2; payment gateway D-06 adalah tahap berikutnya dan tidak menghalangi MVP manual) |
| Fase 1 — Foundation | 🟡 Kode selesai; gate belum lulus — migration `0001–0008` (arsip), `schema.sql` + migration `0009` + `0010` (aktif MySQL), RLS digantikan auth server-side, Edge Function Supabase diarsipkan. Backend Express + MySQL `server/src/` siap digunakan; belum ada `.env` production dan belum ada deploy ke target produksi |
| Fase 2 — Catalog & inquiry | 🟡 Kode selesai; gate belum lulus — katalog slug, dialog form per kategori (Pesan/Konsultasi), admin CRUD produk/paket/kategori, workflow inquiry, dashboard, dan export CSV berjalan penuh di demo dan jalur Express + MySQL ditulis; **alur end-to-end terhadap MySQL nyata belum teruji** |
| Fase 3 — Stabilization & launch | 🟡 Persiapan di repo selesai; gate belum lulus — QA responsif/aksesibilitas dasar dan e2e hijau, SEO dasar (meta + Open Graph), CI GitHub Actions, workflow staging Cloudflare (manual), runbook dengan rollback kini tersedia; **staging/deploy nyata menunggu host Express + MySQL + akun Cloudflare pemilik** |

**Update status 2026-12-11 (Phase 5 batch 1–4 + IMP-08 + Fase 3 prep):** seluruh pekerjaan yang dapat diselesaikan dari dalam repo telah dikerjakan (IMP-01 s.d. IMP-10 selesai pada level kode/demo; IMP-11 selesai pada level persiapan). Satu-satunya pekerjaan tersisa adalah langkah eksternal milik pemilik proyek: menyediakan host Express + MySQL, menerapkan `schema.sql` (database baru) atau migration `0009` + `0010` (database lama), mengisi katalog awal, membuat admin pertama, lalu menjalankan workflow staging — semuanya terdokumentasi langkah demi langkah di `docs/DEPLOYMENT_RUNBOOK.md`. Gate fase dinyatakan lulus hanya setelah langkah eksternal itu dijalankan dan diverifikasi (smoke staging).

> **Dua jalur yang wajib dibedakan (2026-12-11):**
> 1. **Yang sudah berjalan sekarang (fondasi):** katalog + inquiry (dialog Pesan/Konsultasi, workflow admin) pada demo MSW, dengan jalur Express + MySQL ditulis menunggu host nyata — Fase 0–3 di bawah. Fondasi ini tetap dipertahankan; inquiry generik **bukan** Request Layanan dan **bukan** order.
> 2. **Scope MVP yang sudah disetujui namun belum diimplementasikan:** order katalog langsung (Alur A), Request Layanan berpenawaran (Alur B), pembayaran transfer manual penuh + bukti wajib + verifikasi admin, fulfillment, admin order, dan notifikasi WhatsApp/email berbasis event — Tahap 1–10 di bawah. Keputusan D-05/D-17 sudah SUPERSEDED; payment gateway bukan scope sekarang (D-06). Jangan membaca deskripsi fondasi inquiry-first di bagian Fase sebagai scope aktif atau sebagai implementasi transaksional.

## Tahapan implementasi order & Request Layanan (2026-12-11)

Tahapan berikut adalah rencana kerja untuk keputusan terkunci pemilik proyek 2026-12-11 (Alur A order katalog langsung; Alur B Request Layanan; pembayaran manual penuh). Keputusan penguncinya sudah terputus (D-22 s.d. D-32; backend Express + MySQL tunggal D-29) — tetapi **tidak ada tahap yang boleh diklaim selesai sebelum dijalankan dan diverifikasi**: setiap tahap memiliki gate, dan tahap berikutnya tidak dimulai sebelum gate tahap sebelumnya lulus.

| Tahap | Isi pekerjaan | Gate (kriteria lulus) | Blocker / keputusan yang harus selesai dulu |
|---|---|---|---|
| 1. Fondasi | Siapkan host Express + MySQL; terapkan `schema.sql` (database baru) atau migration `0009` + `0010` (database lama); buat admin pertama; isi katalog awal (termasuk estimasi per paket, D-23) | Smoke test API + MySQL lulus; katalog `published` tampil; inquiry demo→nyata mengalir | Host Express + MySQL pemilik (eksternal); kredensial DB (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`) dan R2 (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT_URL`, `R2_BUCKET_NAME`) |
| 1b. Fondasi konfigurasi Phase 1 | Setelah fondasi lulus: taksonomi produk diperluas (D-31) → template produk/form berversi + transisi bertahap dari field hardcoded (D-32) → variasi, pricing rules, kalkulator server, paket multi-produk — rancangan pada `PHASE_1_BACKEND_DESIGN.md` | Admin membuat kategori/produk/template/form/variasi/pricing/paket tanpa coding; harga dihitung server; RLS D-08 teruji | Fondasi (Tahap 1). Keputusan K7/K4 dan penegasan K3/D-08 sudah diberikan pemilik 2026-12-11; pajak/diskon belum diputuskan |
| 2. Order katalog | Spesifikasi final order (snapshot, status terpisah, intake per produk, estimasi D-23) → migration baru + auth server-side → route buat order (harga & estimasi server, idempotency, dedupe, rate limit) → form katalog + ringkasan persetujuan → halaman sukses/kode order | Order katalog tercipta dengan snapshot benar; harga/estimasi tidak dapat diubah klien; double-submit tidak membuat order ganda; order lama tidak berubah saat katalog berubah | Dependensi Tahap 1; D-24 (akses tamu) untuk tampilan status pelanggan |
| 3. Request Layanan | Entitas request + penawaran (bukan reuse inquiry generik); form per kategori (12) dengan nomor referensi; alur tinjau admin → kirim penawaran → persetujuan pelanggan → konversi ke order | Request bernomor tanpa tagihan; hanya penawaran `approved` yang melahirkan order; penolakan/kedaluwarsa tidak melahirkan order | Dependensi Tahap 2 (konversi memakai order) |
| 4. Pembayaran manual | Instruksi transfer penuh; unggah bukti wajib; pencatatan klaim (kode order via WA); review & verifikasi admin dengan alasan penolakan; status bayar terpisah | Tidak ada jalur (klik/WA/AI) yang melunaskan; `verified` hanya oleh admin teraudit atas bukti sah; nominal salah ditolak beralasan | Data rekening operasional pemilik (data, bukan keputusan) |
| 5. Fulfillment | Storage privat (R2) + signed URL; unggah berkas pelanggan; unduh hasil berumur terbatas + kirim ulang via email/WA; (bila ada) pratinjau cetak, produksi, resi, tiga tanggal cetak (D-23) | Tidak ada URL publik permanen; kedaluwarsa dapat diterbitkan ulang; resi tercatat; status kerja & kirim independen; tanggal tiba hanya bila didukung data ekspedisi | Sumber data ekspedisi untuk perkiraan tiba |
| 6. Admin order/request | Antrean order & request, filter per dimensi status, detail snapshot + berkas + pembayaran, verifikasi/penolakan, resi, perubahan jadwal beralasan, kirim ulang notifikasi | Admin menyelesaikan satu order dan satu request→order penuh di UI; semua perubahan teraudit | Tahap 2–5 |
| 7. Notifikasi | Provider WA + email; templat per event status backend (WA setiap perubahan penting; email bukti order & penyerahan file); log + retry; consent/opt-out; secret hanya server | Event penting terkirim ke WA+email uji; kegagalan provider tidak mengubah status bisnis; tidak ada PII di log; tanpa provider terkonfigurasi tidak ada klaim kirim palsu | D-20: pilihan provider + kredensial pemilik (belum tersedia) |
| 8. Pengujian lokal | Unit + e2e Alur A/B, uji negatif role/path pembayaran (bukti+penolakan), uji duplikasi & rate limit, regresi inquiry lama | Seluruh suite hijau lokal; skenario OF-01..OF-20 (`ORDER_FLOWS_BY_CATEGORY.md`) terpetakan ke test | Tahap 2–7 |
| 9. Staging | Deploy staging (Cloudflare + Express/MySQL staging), isi katalog uji, smoke runbook §5, uji rollback | Smoke lulus; rollback teruji; tidak ada secret di bundle/log | Akun Cloudflare + secret repo pemilik |
| 10. Production | Persetujuan eksplisit terpisah; backup/export teruji; monitoring & prosedur insiden; custom domain bila siap | Checklist produksi pada runbook lulus; pemilik menyetujui go-live secara eksplisit | Persetujuan eksplisit pemilik (tidak digantikan delegasi umum) |

Catatan: gateway pembayaran online tetap **di luar** tahapan ini (D-06, tahap pengembangan berikutnya setelah manual MVP terbukti). AI tidak termasuk sebagai aktor penetap status pada tahapan mana pun.

## Fase 0 — Discovery dan fondasi
Output: brief, kebutuhan, arsitektur, data model, UI blueprint, keputusan, risk register, instruksi agent, laporan audit.
Gate: kebutuhan MVP dan keputusan kritis disetujui. **Terpenuhi 2026-12-11**: D-08 (Admin-only MVP), D-09 (IDR), dan D-10 (UTC/`Asia/Jakarta`) telah dikunci atas delegasi pemilik; D-06 (payment gateway) tetap future dan bukan penghalang karena scope pembayaran aktif adalah transfer manual penuh (D-27). Gate ini adalah gerbang historis fondasi Fase 1–3; scope transaksional aktif mengikuti Tahap 1–10 di atas (D-22 s.d. D-30).

## Fase 1 — Foundation
- Audit repository dan dependency.
- Rapikan struktur tanpa merusak desain yang sudah ada.
- Konfigurasi environment (`VITE_API_BASE_URL`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, R2 vars).
- Siapkan Express + MySQL backend (`server/src/`).
- Terapkan `schema.sql` (database baru) atau migration `0009` + `0010` (database lama).
- Buat layout publik dan admin shell.
Gate: build berhasil, koneksi database aman, RLS/auth server-side diuji, tidak ada secret bocor.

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
- Deployment Cloudflare Workers dan domain/subdomain.
Gate: smoke test produksi lulus, auth/role matrix lulus, runbook tersedia.

## Fase lanjutan (belum dijadwalkan)
Customer portal, pembayaran online, subscription, invoice, notifikasi WhatsApp/email, integrasi industri, multi-tenant, analytics lanjutan.

## Aturan fase
Fase berikutnya tidak dimulai sebelum gate fase sebelumnya lulus. Jika waktu/biaya terbatas, kurangi fitur non-esensial, bukan keamanan atau integritas data.
