# Matriks Fitur Frontend & Backend — Digital Toolbox

**Dibuat:** 2026-12-11 sebagai catatan tunggal "fitur apa saja yang diperlukan dan sudah sampai mana" untuk frontend maupun backend, agar pekerjaan berikutnya tertata dan tidak ada status yang diklaim tanpa bukti.

## Legenda status

| Simbol | Arti |
|---|---|
| ✅ | Selesai dan terverifikasi lokal (lint/test/build/e2e hijau pada mode demo) |
| 🟡 | Kode selesai (termasuk jalur Supabase), tetapi **verifikasi terhadap project Supabase nyata belum dilakukan** |
| ⏳ | Persiapan di repo selesai; eksekusi membutuhkan akun/layanan eksternal milik pemilik |
| 🔲 | **Scope MVP yang sudah disetujui (D-22) tetapi belum diimplementasikan** — spesifikasi terkunci, kode belum ada; jangan diklaim berjalan. (Payment gateway/D-06 tetap future di luar scope sekarang.) |

## Klasifikasi bukti audit (2026-12-11)

Setiap fitur dibedakan menurut bukti aktual di repo — laporan/dokumen lama tidak dianggap bukti fitur berjalan:

1. **Sudah ada dan dibuktikan dalam kode** — kode ada dan perilaku teramati lewat test/e2e lokal.
2. **Hanya berjalan sebagai demo/mock** — perilaku terlihat, tetapi data/agennya MSW in-memory (hilang saat reload, bukan produksi).
3. **Baru berupa rancangan/dokumen** — hanya tertulis di dokumen (termasuk draft `orderApi` tak terpakai dan stub Worker); tidak ada perilaku yang dapat dijalankan.
4. **Membutuhkan eksternal** — akun/kredensial/layanan/keputusan pemilik yang belum tersedia.

Pemetaan per kelompok fitur (prioritas: P0 = gate MVP/fondasi, P1 = diperlukan agar alur baru usable, P2 = nyaman/berikutnya):

| Kelompok | Kelas bukti | Bukti kode utama | Prioritas | Dependensi | Kriteria penerimaan (ringkas; rincian di dokumen terkait) |
|---|---|---|---|---|---|
| Storefront katalog/detail (A) | 1 + 2 (UI nyata, data demo) — jalur Supabase = 3 menunggu 4 | `App.tsx`, `ProductCard/Detail/Grid`, `lib/catalog/*` | P0 | D-29 → project Supabase (E) | Produk `published` tampil publik; draft/archived tidak tampil; pencarian/filter benar (TC katalog) |
| Dialog form Pesan/Konsultasi inquiry (B1–B7) | 1 + 2; jalur Supabase = 3 menunggu 4 | `InquiryDialog/Form`, `inquiryFields.ts`, `lib/api/inquiry.ts` | P0 | E + G1 terdeploy | Submit valid menghasilkan kode referensi unik; invalid ditolak server; field per kategori sesuai §B |
| Admin katalog & inquiry (C) | 1 + 2; jalur Supabase = 3 menunggu 4 | `components/admin/*`, `lib/admin/*`, hooks | P0 | H1 + F (RLS) | CRUD + workflow bekerja sebagai admin; non-admin ditolak (TC-15..19) |
| Order katalog langsung (baru, §L) | 3 (spesifikasi terkunci) | — (hanya draft `orderApi` di `client.ts`, tidak dirutekan) | P1 | Tahap 1 fondasi (project Supabase) → entitas order konseptual → Tahap 2 roadmap | Order tercipta dengan snapshot; transfer hanya berstatus lunas setelah admin verifikasi bukti; tanpa konfirmasi ulang ke pelanggan |
| Request Layanan & penawaran (baru, §L) | 3 (spesifikasi terkunci; pola inquiry saat ini adalah pendahuluan parsial, bukan Request) | — (inquiry generik `inquiries` ≠ request berpenawaran) | P1 | Entitas request/penawaran konseptual (§DATA_MODEL 6) → Tahap 3 roadmap | Request bernomor; tidak ada tagihan sebelum penawaran disetujui; konversi ke order hanya dari penawaran disetujui |
| Pembayaran manual (baru) | 3 (spesifikasi terkunci) | — | P1 | Tahap 4 roadmap; data rekening operasional pemilik | Status bayar terpisah dari order; bukti wajib; lunas hanya oleh admin; penolakan beralasan; klik/WA/AI tidak melunasi |
| Fulfillment & pengiriman (baru) | 3 | — | P1 | Order + pembayaran + D-21/D-23 | File privat/berumur terbatas; produksi+resi tercatat; status kerja & kirim terpisah |
| Notifikasi WA/email (B9) | 4 (provider/kredensial belum dipilih, D-20) | — | P1 | D-20 + kredensial pemilik | Event penting terkirim via WA+email dengan consent & opt-out; kegagalan tidak mengubah status bisnis secara salah |
| Database/RLS/Auth/Edge inquiry (E–H) | 3 (file tertulis) + 4 (project belum ada) | `supabase/migrations/0001–0005`, `functions/create-inquiry`, `lib/supabase/client.ts` | P0 | Akun Supabase pemilik | `db push` bersih; TC-09..19 lulus terhadap project nyata |
| DevOps/staging (K) | 1 (workflow tertulis) + 4 (akun Cloudflare/secret) | `.github/workflows/*`, `wrangler.jsonc`, runbook | P0 untuk staging | Project Supabase + akun Cloudflare | Smoke runbook §5 lulus di staging; rollback teruji |

**Konflik backend — terselesaikan (ringkas; lengkap di `ARCHITECTURE.md` §3.2):** keputusan pemilik 2026-12-11 (D-29 LOCKED) menetapkan **Supabase sebagai backend tunggal**; dokumen arsip API eksternal/MySQL dinyatakan superseded untuk proyek ini — riwayat dipertahankan, tidak diaktifkan, dan tidak ada backend kedua yang dibangun. Keputusan terkunci bukan berarti project sudah ada: pembuatan project + penerapan migration tetap Tahap 1 milik pemilik akun.

**Keputusan terkunci 2026-12-11 (spesifikasi disetujui, implementasi belum berjalan):** D-22 mengaktifkan scope order katalog + Request Layanan + pembayaran manual (D-05/D-17 SUPERSEDED); Alur A order katalog langsung diproses setelah bukti transfer diverifikasi admin tanpa konfirmasi ulang; Alur B Request Layanan berpenawaran sebelum order; pembayaran transfer manual penuh + bukti wajib (D-27); estimasi wajib per paket dengan tanggal produksi/kirim/tiba terpisah untuk cetak (D-23); status terpisah + snapshot (D-28); notifikasi WhatsApp setiap perubahan status penting yang dipicu event backend dengan log + retry, email untuk bukti order & penyerahan file, AI dilarang menetapkan status (D-30); file privat + tautan terbatas (D-21). Eksekusi mengikuti Tahap 1–10 pada `ROADMAP.md`; lihat `ORDER_FLOWS_BY_CATEGORY.md` untuk rincian alur.

## A. Frontend — Storefront publik

| # | Fitur | Frontend | Backend yang menopang | Status |
|---|---|---|---|---|
| A1 | Beranda: hero + pencarian, seksi katalog | `src/App.tsx` (HomePage) | Katalog demo (`src/data/products.ts`) atau Supabase `products` published | ✅ / 🟡 |
| A2 | Pencarian hero membawa kata kunci ke katalog (`?search=`) | `src/App.tsx` | — (filter klien) | ✅ |
| A3 | Katalog `/katalog` + `/kategori/:category`: filter kategori, pencarian, loading/empty/error | `CatalogPage`, `CategoryFilter`, `ProductGrid`, `Skeleton` | Adapter katalog `src/lib/catalog/catalog.ts` (demo filter / PostgREST published) | ✅ / 🟡 |
| A4 | Kartu produk: kategori, judul, ringkasan, harga IDR, badge Konsultasi/DEMO, diskon | `ProductCard.tsx` | `product_plans` (harga terendah; `custom_quote` → "Konsultasi harga") | ✅ / 🟡 |
| A5 | Detail produk `/produk/:slug`: tab Ringkasan/Alur Pemesanan/Detail, harga & paket, related | `ProductDetail.tsx` | PostgREST by slug (hanya `published` untuk publik) | ✅ / 🟡 |
| A6 | Halaman tidak ditemukan (slug tak dikenal) | `NotFoundPage` di `App.tsx` | — | ✅ |
| A7 | Navbar + footer, CTA "Hubungi Kami" | `Navbar`/`Footer` di `App.tsx` | — | ✅ |

## B. Frontend — Dialog form Pesan / Minta Konsultasi

| # | Fitur | Frontend | Backend yang menopang | Status |
|---|---|---|---|---|
| B1 | Form hanya muncul setelah klik tombol (`Pesan Sekarang` / `Minta Konsultasi` / `Hubungi Kami` / `Buka Formulir`), tidak pernah tampil permanen | `InquiryDialog.tsx` (role=dialog, Esc/overlay, fokus terperangkap & kembali) dipasang di kartu, detail, navbar, seksi kontak | — | ✅ |
| B2 | Mode **order** produk harga tetap: data pembeli, WhatsApp wajib, consent kontak wajib, catatan opsional | `InquiryForm.tsx` mode `order` | Submit inquiry (lihat G1/E3); **bukan** checkout — kode saat ini baru mengirim inquiry, belum ada order/pembayaran yang berjalan. Order katalog + pembayaran transfer manual penuh adalah scope MVP yang telah disetujui (D-22/D-25/D-27) namun **belum diimplementasikan** | ✅ / 🟡 |
| B3 | Mode **consultation** produk konsultasi (`analysis-consultation`/`custom_quote`) | `InquiryForm.tsx` mode `consultation` | Submit inquiry | ✅ / 🟡 |
| B4 | Field khusus per kategori (`orderFlow`): instant-download, custom-design (jenis, tema, bahan cetak, jumlah, data acara, tautan berkas), website-app-automation (tujuan, fitur, referensi, domain/hosting, konten, target tanggal, anggaran), analysis-consultation (topik, data, tujuan bisnis, jadwal, kompetitor) | `inquiryFields.ts` + `InquiryForm.tsx` (jawaban disusun ke `message` ≤2000 char) | Kolom `inquiries.message` (teks terbaca manusia) | ✅ |
| B5 | Daftar "Yang perlu Anda siapkan" dari `requirements` produk | `InquiryForm.tsx` | Data produk | ✅ |
| B6 | Validasi klien bahasa Indonesia per field + error server aman | `InquiryForm.tsx` | Validasi server Edge Function (G1) | ✅ / 🟡 |
| B7 | Sukses menampilkan kode referensi + waktu WIB; anti dobel-submit | `InquiryForm.tsx` | `reference_code` dari server | ✅ / 🟡 |
| B8 | Unggah berkas/foto dari form | — | — | 🔲 Upload nyata belum ada; saat ini hanya field **tautan** berkas (custom-design). Butuh Storage + signed URL (IMP-14/D-21) |
| B9 | Notifikasi WhatsApp/email otomatis setelah kirim | Teks sukses hanya menyatakan tim akan menghubungi | — | 🔲 Belum ada (bagian IMP-15/D-20) |

## C. Frontend — Admin (route `/admin/*`)

| # | Fitur | Frontend | Backend yang menopang | Status |
|---|---|---|---|---|
| C1 | Login admin (demo di dev; Supabase Auth bila env terisi) + guard rute + logout | `AdminLogin.tsx`, `AdminAuth.tsx`, `adminSession.ts` | Supabase Auth + `profiles.role` (H1) / MSW demo | ✅ / 🟡 |
| C2 | Dashboard: statistik permintaan + permintaan terbaru | `AdminDashboard.tsx` | `inquiries` (RLS admin) / MSW | ✅ / 🟡 |
| C3 | Daftar produk semua status + filter status berhitung + pencarian + badge | `AdminProducts.tsx` | `products`+`product_plans` (RLS admin) / MSW | ✅ / 🟡 |
| C4 | Tambah produk: form dialog + editor paket (billing, harga, fitur), slug otomatis | `AdminProductForm.tsx` | Insert `products` + `product_plans` / MSW POST | ✅ / 🟡 |
| C5 | Ubah produk (termasuk ganti paket) + ubah status aktif/nonaktif + arsip | `AdminProductForm.tsx`, toggle di `AdminProducts.tsx` | Update `products`; paket diganti (delete+insert); status `draft/published/archived` | ✅ / 🟡 |
| C6 | Kategori: buat, aktif/nonaktif, hitungan produk; penonaktifan kategori berisi produk ditolak; tidak ada hapus permanen dari UI | `AdminCategories.tsx` (`/admin/kategori`) | `categories` / MSW | ✅ / 🟡 |
| C7 | Workflow inquiry: daftar+filter status+cari, panel detail, ubah status, penugasan, catatan internal, riwayat event WIB | `AdminInquiries.tsx` | RPC `admin_update_inquiry` + trigger event (E4) / MSW store bersama | ✅ / 🟡 |
| C8 | Export CSV permintaan (sesuai filter, anti formula-injection) | `AdminInquiries.tsx` + `exportInquiries.ts` | Data yang sudah dimuat klien (tidak ada endpoint baru) | ✅ |

## D. Frontend — Umum (UX/SEO/kualitas)

| # | Fitur | Status |
|---|---|---|
| D1 | Bahasa Indonesia, format Rupiah, tanggal `Asia/Jakarta` (WIB), harga `custom_quote` tidak pernah Rp0 | ✅ |
| D2 | Mobile-first responsif (360px–desktop), tanpa overflow horizontal, target sentuh ≥44px | ✅ (e2e 360/390/414/768/1280) |
| D3 | Aksesibilitas dasar: `:focus-visible`, aria pada dialog/form/filter, kontras status | ✅ |
| D4 | SEO dasar: `meta description`, Open Graph, Twitter card, `lang="id"`, `theme-color` | ✅ |
| D5 | Sistem pengujian: Vitest (unit) + Playwright Chromium (e2e) + MSW | ✅ 31 unit + 35 e2e |

## E. Backend — Database Supabase (belum diterapkan ke project)

| # | Fitur | File | Status |
|---|---|---|---|
| E1 | Tabel inti: `profiles`, `categories`, `products`, `product_plans`, `inquiries`, `inquiry_events` + constraint/indeks/trigger | `supabase/migrations/0001–0003` | 🟡 File selesai; **belum di-push** |
| E2 | Policy lintas tabel (paket publik hanya dari produk published; event hanya admin) | `supabase/migrations/0004_policies.sql` | 🟡 |
| E3 | Workflow inquiry: RPC `admin_update_inquiry` (status/catatan/penugasan atomik, note via `app.inquiry_note`) | `supabase/migrations/0005_inquiry_workflow.sql` | 🟡 |
| E4 | Trigger audit: event otomatis saat status/penugasan berubah; `published_at` otomatis; penjaga kolom role profil | `0001`–`0003`, `0005` | 🟡 |
| E5 | Seed katalog produksi | — | 🔲 Belum ada `seed.sql`; katalog produksi mulai kosong sampai diisi manual/admin (langkah §M3) |
| E6 | Storage berkas (foto/dokumen/unduhan) | — | 🔲 Belum ada (IMP-14/D-21) |

## F. Backend — RLS & keamanan

| # | Fitur | Status |
|---|---|---|
| F1 | RLS aktif di 6 tabel; publik hanya membaca kategori aktif, produk `published`, paket aktif dari produk published | 🟡 Ditulis konservatif (default tolak); uji negatif TC-15..TC-19 menunggu project |
| F2 | Tulis `inquiries` publik hanya lewat Edge Function service-role; tidak ada policy INSERT anon | 🟡 |
| F3 | `profiles`: baca/ubah milik sendiri; ubah `role` hanya admin (anti eskalasi) | 🟡 |
| F4 | Frontend hanya memakai anon key publik; service-role hanya di Edge Function; demo admin tidak masuk bundle produksi | ✅ Lokal terverifikasi (build scan); 🟡 untuk project nyata |

## G. Backend — Edge Function & API

| # | Fitur | Status |
|---|---|---|
| G1 | `create-inquiry`: CORS allowlist, honeypot, validasi server, produk/paket harus published/aktif, kode `INQ-YYYYMMDD-XXXXXX`, insert inquiry+event dengan rollback manual, dedupe 5 menit (email+pesan+produk), rate limit 5/jam per email | 🟡 Kode selesai; **belum dideploy** → TC-09..TC-14 menunggu project |
| G2 | Rate limit per IP per spesifikasi | 🔲 Belum terimplementasi (butuh storage khusus platform; dinyatakan terbuka di `API_CONTRACT.md`) |
| G3 | API REST lama (`/api/v1/*` di `src/lib/api/client.ts`) | ✅ Hanya untuk mode demo/MSW + transisi; bukan jalur produksi (Supabase adalah jalur produksi) |

## H. Backend — Auth admin

| # | Fitur | Status |
|---|---|---|
| H1 | Login Supabase Auth (sesi di memori klien), profil otomatis `handle_new_user`, role dari `profiles` | 🟡 Kode selesai; signup publik dimatikan (`config.toml`); uji TC-15/TC-16 menunggu project |
| H2 | Akun customer | 🔲 **Tidak ada** — D-08: MVP admin-only |
| H3 | Role operator | 🔲 Fungsi `is_operator_or_admin()` disiapkan di DB, policy operator tidak diaktifkan di MVP (D-08) |

## I. Lapisan data klien (penghubung frontend↔backend)

| # | Fitur | File | Status |
|---|---|---|---|
| I1 | Supabase client singleton env-gated (`null` bila belum dikonfigurasi → mode demo) | `src/lib/supabase/client.ts`, `src/lib/env.ts` | ✅ |
| I2 | Adapter katalog: mapping baris Supabase → `Product` (slug, orderFlow dari `product_type`, label harga, `custom_quote` → konsultasi) | `src/lib/catalog/catalog.ts` | ✅ / 🟡 |
| I3 | Hooks TanStack Query katalog + admin (produk, kategori, inquiry, events) dengan invalidasi cache | `src/lib/api/hooks.ts`, `src/lib/catalog/hooks.ts` | ✅ |
| I4 | Library admin Supabase: produk CRUD, kategori, workflow inquiry | `src/lib/admin/products.ts`, `src/lib/admin/inquiries.ts` | ✅ / 🟡 |
| I5 | Submit inquiry publik (Edge Function bila Supabase, MSW bila demo) | `src/lib/api/inquiry.ts` | ✅ / 🟡 |

## J. Mode demo MSW (development saja — bukan backend)

| Handler | Cakupan | Status |
|---|---|---|
| `src/mocks/handlers/catalog.ts` | Katalog/produk demo | ✅ |
| `src/mocks/handlers/inquiries.ts` + `inquiryStore.ts` | Submit inquiry demo (kode referensi, dedupe) menjadi data awal admin | ✅ |
| `src/mocks/handlers/admin.ts` | Login demo, CRUD produk+kategori demo (in-memory) | ✅ |
| `src/mocks/handlers/adminInquiries.ts` | Workflow inquiry demo (status, penugasan, catatan, event) | ✅ |

## K. DevOps / deployment

| # | Fitur | Status |
|---|---|---|
| K1 | Build Vite + Worker `wrangler.jsonc` (aset SPA, `run_worker_first` `/api/*`) | ✅ |
| K2 | CI GitHub Actions: lint + test + build + e2e Chromium | ⏳ Workflow tertulis; berjalan setelah commit ter-push ke GitHub |
| K3 | Deploy staging Cloudflare via `workflow_dispatch` (secret milik pemilik) | ⏳ Menunggu akun Cloudflare + secret repo |
| K4 | Runbook: build, env saat build (wajib rebuild bila `VITE_*` berubah), smoke §5, rollback `wrangler rollback`, export CSV cadangan | ✅ Dokumen (`docs/DEPLOYMENT_RUNBOOK.md`) |

## L. Future — belum dikerjakan (keputusan D-22 s.d. D-30 terkunci sebagai spesifikasi; rancangan konseptual di ORDER_FLOWS/DATA_MODEL/API_CONTRACT)

| ID | Fitur | Syarat |
|---|---|---|
| IMP-12 | Skema order katalog langsung (`orders`+snapshot, `order_events`, `order_files`, `order_notifications`) + RLS + Edge Function `create-order` — **rancangan**, belum ada migration/kode | Project Supabase (keputusan D-29/D-22/D-25 sudah terkunci) |
| IMP-13 | Form order katalog per produk/kategori + ringkasan persetujuan sebelum order dibuat (bukan konfirmasi ulang admin) | IMP-12 |
| IMP-14 | Unggah berkas privat + signed URL unduhan/pengiriman | IMP-12, D-21 |
| IMP-15 | Request Layanan: form per kategori → nomor referensi → penawaran admin → persetujuan pelanggan → konversi ke order | D-26, IMP-12 |
| IMP-16 | Pembayaran manual: instruksi transfer, klaim pelanggan (kode order via WA), verifikasi admin, status bayar terpisah | D-27, rekening operasional pemilik |
| IMP-17 | Fulfillment: unduhan privat, produksi undangan cetak + resi, admin order queue, notifikasi WA/email | IMP-12..16, D-20/D-23 |
| IMP-18 | E2E alur beli/request + security/privacy review (termasuk larangan meminta secret via form) | Semua IMP di atas |
| D-06 | Payment gateway online | Tahap berikutnya setelah manual MVP; keputusan tersendiri |

## M. Urutan pengerjaan berikutnya (fondasi yang tersisa; scope transaksional §L mengikuti Tahap 2–10)

Semua pekerjaan yang dapat dilakukan dari dalam repo telah selesai. Urutan berikut adalah langkah eksternal milik pemilik proyek, lalu verifikasi oleh repo:

1. **Buat project Supabase + isi `.env` lokal sendiri** — prosedur `docs/SUPABASE_SETUP_AND_VERIFICATION.md` §1–§3. (Kredensial tidak pernah melalui chat/commit.)
2. **Terapkan migration `0001–0005`** (`npx supabase db push`, CLI 3.6.0 terverifikasi via npx) dan verifikasi 6 tabel + RLS aktif (§2 dokumen setup).
3. **Isi katalog awal + buat admin pertama** — kategori/produk `published` via Dashboard/admin UI (belum ada `seed.sql`), user Auth lalu naikkan `profiles.role='admin'` (§3, §5).
4. **Deploy Edge Function `create-inquiry`** + verifikasi secret `ALLOWED_ORIGINS` (§4).
5. **Uji penerimaan terhadap project nyata** — TC-15..TC-19 (RLS/auth), TC-09..TC-14 (Edge Function), TC-27..TC-33 (workflow), dan alur pengunjung→inquiry→admin end-to-end (`docs/ACCEPTANCE_CRITERIA.md`).
6. **Staging Cloudflare** — isi secret GitHub Actions, jalankan `deploy-staging.yml`, smoke test runbook §5, catat hasil rollback (§6). Production deployment memerlukan persetujuan eksplisit terpisah.

Setelah langkah 1–6 lulus, gate Fase 1–3 pada `docs/ROADMAP.md` dinyatakan terpenuhi. Keputusan scope fitur §L sudah terkunci (D-22); eksekusinya mengikuti **Tahap 1–10 pada `ROADMAP.md`** (fondasi → order katalog → Request → pembayaran manual → fulfillment → admin order → notifikasi → pengujian lokal → staging → production), dengan pilihan provider WhatsApp/email (D-20) sebagai dependensi eksternal Tahap 7 yang belum tersedia.
