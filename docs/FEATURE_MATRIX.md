# Matriks Fitur Frontend & Backend — Digital Toolbox

**Dibuat:** 2026-12-11 sebagai catatan tunggal "fitur apa saja yang diperlukan dan sudah sampai mana" untuk frontend maupun backend, agar pekerjaan berikutnya tertata dan tidak ada status yang diklaim tanpa bukti.

## Legenda status

| Simbol | Arti |
|---|---|
| ✅ | Selesai dan terverifikasi lokal (lint/test/build/e2e hijau pada mode demo) |
| 🟡 | Kode selesai (termasuk jalur Supabase), tetapi **verifikasi terhadap project Supabase nyata belum dilakukan** |
| ⏳ | Persiapan di repo selesai; eksekusi membutuhkan akun/layanan eksternal milik pemilik |
| 🔲 | Future / belum masuk scope MVP — memerlukan keputusan baru (D-xx) sebelum dikerjakan |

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
| B2 | Mode **order** produk harga tetap: data pembeli, WhatsApp wajib, consent kontak wajib, catatan opsional | `InquiryForm.tsx` mode `order` | Submit inquiry (lihat G1/E3); **bukan** checkout — tidak ada pembayaran di MVP (D-17) | ✅ / 🟡 |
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

## L. Future — belum dikerjakan (perlu keputusan D-20..D-24 / D-06)

| ID | Fitur | Syarat |
|---|---|---|
| IMP-12 | Skema order (`orders`, `order_events`, `order_files`, `order_notifications`) + RLS + Edge Function `create-order` | D-22 + project Supabase |
| IMP-13 | Intake/wizard beli per kategori (bukan sekadar form dialog inquiry) | IMP-12 |
| IMP-14 | Unggah berkas privat + signed URL unduhan/pengiriman | IMP-12, D-21 |
| IMP-15 | Notifikasi WA/email (template, retry, consent tercatat) | IMP-12, D-20 |
| IMP-16 | Admin order queue (status, resi, tenggat, kirim ulang notifikasi) | IMP-12..15 |
| IMP-17 | E2E alur beli + security/privacy review | Semua IMP di atas |
| D-06 | Pembayaran (gateway/transfer manual, provider, rekonsiliasi) | Keputusan pembayaran tersendiri; di luar MVP inquiry-first (D-17 tetap LOCKED) |

## M. Urutan pengerjaan berikutnya (satu-satunya pekerjaan tersisa untuk MVP)

Semua pekerjaan yang dapat dilakukan dari dalam repo telah selesai. Urutan berikut adalah langkah eksternal milik pemilik proyek, lalu verifikasi oleh repo:

1. **Buat project Supabase + isi `.env` lokal sendiri** — prosedur `docs/SUPABASE_SETUP_AND_VERIFICATION.md` §1–§3. (Kredensial tidak pernah melalui chat/commit.)
2. **Terapkan migration `0001–0005`** (`npx supabase db push`, CLI 3.6.0 terverifikasi via npx) dan verifikasi 6 tabel + RLS aktif (§2 dokumen setup).
3. **Isi katalog awal + buat admin pertama** — kategori/produk `published` via Dashboard/admin UI (belum ada `seed.sql`), user Auth lalu naikkan `profiles.role='admin'` (§3, §5).
4. **Deploy Edge Function `create-inquiry`** + verifikasi secret `ALLOWED_ORIGINS` (§4).
5. **Uji penerimaan terhadap project nyata** — TC-15..TC-19 (RLS/auth), TC-09..TC-14 (Edge Function), TC-27..TC-33 (workflow), dan alur pengunjung→inquiry→admin end-to-end (`docs/ACCEPTANCE_CRITERIA.md`).
6. **Staging Cloudflare** — isi secret GitHub Actions, jalankan `deploy-staging.yml`, smoke test runbook §5, catat hasil rollback (§6). Production deployment memerlukan persetujuan eksplisit terpisah.

Setelah langkah 1–6 lulus, gate Fase 1–3 pada `docs/ROADMAP.md` dinyatakan terpenuhi. Fitur L (checkout/order/pembayaran) hanya dimulai bila D-20..D-24 dan D-06 diputuskan.
