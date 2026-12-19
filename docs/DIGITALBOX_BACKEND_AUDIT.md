# Audit Backend DigitalBox — Langkah 1 (Master Prompt Backend)

**Tanggal:** 2026-12-11 · **Sifat:** audit hanya-baca + dokumentasi. **Tidak ada perubahan kode,
migration baru, backend baru, atau deploy pada tahap ini.** Tahap 2–7 (implementasi bertahap)
**tidak dimulai** sebelum audit ini selesai dan arahnya disetujui. HEAD saat audit: `8ff4a61`.

Acuan: Master Development Prompt “DigitalBox Backend System” (configurable multi-category
commerce & service platform) yang dibandingkan dengan kondisi repo aktual dan keputusan
terkunci di `DECISION_LOG.md` (D-02 Supabase tunggal, D-22/D-25–D-30 scope order/Request/
pembayaran manual, D-24 token tamu, D-08 Admin-only MVP).

## 1. Teknologi yang digunakan

| Aspek | Aktual repo |
|---|---|
| Frontend | React 19 + TypeScript + Vite 8 SPA, React Router 8, TanStack Query 5, Tailwind 4 (terpasang; gaya utama CSS per komponen) |
| Bahasa | TypeScript (strict via `tsc -b`) |
| Backend target (terkunci D-29) | **Supabase**: PostgreSQL 15 + Auth + Storage (direncanakan) + PostgREST + Edge Functions (Deno). Client resmi `@supabase/supabase-js` |
| Backend aktif hari ini | **Demo MSW** (`msw` 3) di browser dev + test Node — bukan backend nyata |
| ORM | `drizzle-orm`/`drizzle-kit` terpasang di dependencies tetapi **tidak dipakai** di `src/` (akses data lewat supabase-js). Kandidat penghapusan agar tidak menyesatkan (keputusan implementasi, bukan sekarang) |
| Validasi | Zod terpasang; validasi manual dominan di form/handler/Edge Function |
| Hosting | Cloudflare (Vite plugin + `wrangler.jsonc`); `worker/index.ts` masih **stub** (respons 404/`/api/*` JSON statis) — aset SPA yang melayani |
| Test/CI | Vitest (43 test) + Playwright Chromium (39 e2e) + oxlint; GitHub Actions `ci.yml` + `deploy-staging.yml` ada |
| Env | `.env.example` hanya nama: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_APP_VERSION`. **Tidak ada `.env` lokal** → Supabase belum terhubung |
| Ukuran | 69 file `src/` (~8.900 baris TS/TSX), 26 file `docs/`, 8 migration, 1 Edge Function |

## 2. Struktur backend saat ini

- `supabase/migrations/0001–0008` — **tertulis, belum diterapkan** ke project mana pun
  (tidak ada project Supabase; `config.toml` masih default CLI, `project_id="digital-toolbox"`,
  `auth.enable_signup=false`, site_url `http://localhost:5174`).
- `supabase/functions/create-inquiry/index.ts` — satu-satunya Edge Function (submit inquiry:
  CORS, honeypot, validasi server, cek produk published/kategori aktif/paket milik produk,
  reference `INQ-…`, dedupe + rate limit, service-role hanya di server). **Belum dideploy.**
- `src/lib/supabase/client.ts` — client env-gated (null bila env kosong → fallback demo).
- `src/lib/catalog/catalog.ts` — adapter katalog (Supabase PostgREST bila terkonfigurasi,
  demo statis bila tidak) + mapper/normalizer.
- `src/lib/admin/products.ts` — adapter CRUD produk/kategori admin (Supabase) yang sama
  dipakai demo (handler MSW meniru kontraknya).
- `src/mocks/handlers/*` — MSW: catalog, inquiries, admin (auth demo, produk, kategori,
  workflow inquiry). In-memory store per sesi browser.
- `worker/index.ts` — stub Cloudflare lama; tidak ada API server-side selain Edge Function.

## 3. Modul yang sudah tersedia

| Modul (Master §) | Status aktual |
|---|---|
| Category Management (§5) | **Ada (demo aktif; Supabase tertulis).** Admin CRUD kategori (nama/slug/deskripsi/order/aktif). Belum: subkategori, icon/image upload, SEO per kategori, arsip (hanya nonaktif) |
| Product Management (§6) | **Ada (demo aktif; Supabase tertulis).** `products` (nama/slug/deskripsi/`product_type` 4 nilai/status/featured) + `product_plans`. Belum: SKU, gallery/media, subcategory, SEO, sales/fulfillment type eksplisit (diturunkan dari `product_type`/`orderFlow`) |
| Dynamic Config per kategori (§7, interim) | **Ada sebagian, hardcoded per kategori** — pola yang baru dibangun: `EbookDetails` (0006), `UndanganDesainDetails` (0007), `WebsiteDetails` (0008) sebagai jsonb + normalizer + seksi admin + intake pelanggan kondisional. Ini **bukan** Dynamic Product Configuration Engine (§7 Master): tidak ada template produk/form yang dapat diatur admin |
| Dynamic Form Builder (§8) | **Belum ada.** Field pelanggan hardcoded di `inquiryFields.ts` (+ builder per kategori Ebook/Undangan/Website di `InquiryForm.tsx`); jawaban disimpan sebagai satu teks `message` (≤2000 char), bukan `form_answers` terstruktur |
| Variations (§9) | **Belum ada.** Paket (`product_plans`) + fitur teks adalah satu-satunya variasi; tidak ada option/variation dengan harga tambahan |
| Pricing Engine (§10) | **Belum ada.** Harga = `product_plans.price_amount` statis; tidak ada aturan jumlah/ukuran/add-on/diskon/pajak, tidak ada kalkulator server untuk order (karena belum ada order), tidak ada price history |
| Package & Bundle (§11) | **Belum ada** sebagai bundle multi-produk. `product_plans` adalah paket satu produk, bukan komposisi produk |
| Customer Management (§12) | **Belum ada entitas.** Kontak hanya kolom pada `inquiries` (nama/bisnis/email/phone). Tidak ada record pelanggan, riwayat, atau linking |
| Order Management (§13) | **Belum ada.** Belum ada tabel orders/items/snapshot/history apa pun. Submit pelanggan hari ini = **inquiry**, bukan order (lihat §5 audit) |
| Workflow & Fulfillment (§14) | **Belum ada** selain status workflow inquiry (`new→…→won/lost` + `inquiry_events`). Tidak ada workflow template/versioning |
| Vendor (§15), Shipping (§16) | **Belum ada** (resi hanya ada sebagai rancangan konseptual di docs) |
| Payment (§17) | **Belum ada.** Tidak ada tabel pembayaran, invoice, webhook, atau adapter gateway/manual yang berjalan |
| File Management (§18) | **Belum ada.** Tidak ada bucket/storage client sama sekali di kode; unggah foto pelanggan tidak tersedia (hanya field tautan teks) |
| Notification (§19) | **Belum ada pengiriman.** Tidak ada provider, template, log, atau retry (D-20 OPEN) |
| AI Mgmt (§20) / Subscription & License (§21) / AI Automation (§22) | **Belum ada.** Tidak ada tabel/kolom AI, langganan, lisensi, atau kredensial di mana pun |
| Staff & RBAC (§23) | **Sebagian fondasi:** Supabase Auth + `profiles.role` (`admin` aktif; `operator` disiapkan tapi policy tidak aktif per D-08) + `is_admin()`/`is_operator_or_admin()`. Demo memakai kredensial demo MSW. Belum: 10 role Master, permission per modul, audit log |
| Dashboard & Analytics (§24) | **Sebagian (demo):** dashboard admin demo berbasis data MSW. Belum: metrik transaksi dari database nyata, filter tanggal/kategori |
| Content (§25) / Reviews (§26) | **Belum ada** modul backend (konten hardcoded di frontend) |
| Security & Audit (§20/§29) | RLS tertulis untuk 4 tabel fondasi; validasi server Edge Function; rate limit/dedupe inquiry. Belum teruji terhadap project nyata |

## 4. Modul yang perlu diperbaiki (sebelum/selama Phase 1)

1. **Fondasi belum pernah dijalankan terhadap database nyata.** Migration `0001–0008` dan
   Edge Function `create-inquiry` belum diterapkan/diuji (TC RLS di `SUPABASE_SETUP_AND_VERIFICATION.md`).
   Seluruh jalur Supabase saat ini adalah kode yang belum terverifikasi terhadap project.
2. **`product_type` hanya 4 nilai** (`saas, web_app, template, service`) vs Master §6
   (6 product type) + sales model (8) + fulfillment type (7) yang eksplisit. Pemetaan
   `product_type → orderFlow` di adapter adalah penyederhanaan yang perlu diganti desain
   eksplisit pada Phase 1 bila Master diadopsi — perubahan skema terukur, bukan ganti teknologi.
3. **Jawaban form sebagai teks bebas** (`inquiries.message` ≤2000 char): tidak dapat
   diquery per-field, tidak ada validasi server per-field untuk field kategori, dan
   menggabungkan banyak jawaban ke satu pesan berisiko terpotong (`slice(0,2000)`).
   Dynamic Form Builder (§8) mensyaratkan `form_answers` terstruktur.
4. **Detail per kategori hardcoded** (Ebook/Undangan/Website): berfungsi dan tervalidasi,
   tetapi setiap kategori baru saat ini menuntut perubahan kode — persis yang dilarang
   prinsip Master §1/§7. Phase 1 harus memutuskan nasib pola ini (dipertahankan sebagai
   field bawaan template vs digantikan form builder) tanpa merusak data yang sudah tersimpan.
5. **`worker/index.ts` stub** masih merespons `/api/*` dengan JSON statis pada deploy
   Cloudflare — tidak berbahaya untuk SPA, tetapi tidak boleh dianggap API.
6. **Dependensi tak terpakai** (`drizzle-orm`, `drizzle-kit`) — bersihkan atau pakai,
   jangan biarkan ambigu.
7. **Kategori seed demo beririsan dengan contoh Master** (kategori awal Master: Analisis &
   Strategi, AI Applications, AI Automation, UMKM & Business Support) — katalog aktual
   memakai 12 kategori pemilik (termasuk Ebook/Undangan/Website). Keduanya sah sebagai
   *data*, tetapi Master melarang hardcode daftar kategori: frontend saat ini masih
   memuat union kategori di `src/data/products.ts` untuk demo — jalur Supabase sudah
   membaca kategori dari database.

## 5. Masalah database

- **Belum ada database yang terhubung.** Tidak ada `.env`, tidak ada project, tidak ada
  `supabase link`. Semua klaim “Supabase” = kode + migration tertulis.
- Skema fondasi kecil: `profiles`, `categories`, `products`, `product_plans`, `inquiries`,
  `inquiry_events` (+3 kolom jsonb detail per kategori pada `products`). Dari ±40 tabel
  minimal Master §27, yang ada hanya 6 (+kolom jsonb).
- Tidak ada: `customers`, `orders`/`order_items`/snapshot, `payments`/`invoices`,
  `form_templates`/`form_fields`/`form_answers`, `product_variants`, `pricing_rules`,
  `packages`/`package_items`, `workflow_*`, `vendors`, `shipments`, `files`, `notifications`,
  `ai_*`, `subscriptions`/`licenses`, `staff`/`roles`/`permissions`, `content/reviews`, `audit_logs`.
- `inquiries.message` adalah satu-satunya tempat jawaban form — tidak ada relasi jawaban.
- Tidak ada migrasi seed produksi (disengaja: demo bukan data produksi); katalog produksi
  kosong sampai pemilik mengisi.
- Positif: FK, CHECK, unique (slug/reference_code), index antrean/pencarian, trigger
  `updated_at`/`published_at`, dan RLS sudah ditulis mengikuti `DATABASE_SPECIFICATION.md`.

## 6. Masalah keamanan

- **Demo MSW tidak aman secara desain** (kredensial demo tampil di UI dev; bukan backend).
  Guard produksi sudah ada (panel admin sembunyi bila Supabase belum terkonfigurasi) —
  pertahankan; jangan pernah deploy mode demo sebagai “backend”.
- RLS tertulis tetapi **belum diuji** terhadap project nyata dengan role berbeda
  (`anon`, `authenticated` admin, non-admin) — syarat Master §29 belum terpenuhi.
- Tidak ada: rate limiting selain di Edge Function inquiry, audit log, storage privat,
  signed URL, OTP tracking (D-24 token dirancang, belum diimplementasikan), webhook
  signature (belum ada gateway), background jobs.
- Secret hygiene saat ini benar: hanya anon key publik yang direncanakan di frontend;
  service-role hanya di Edge Function. Pertahankan aturan itu untuk vendor/AI keys kelak.
- `enable_signup=false` di `config.toml` — pembuatan admin pertama harus lewat Dashboard
  + penetapan role terkontrol (sudah terdokumentasi).

## 7. Konflik Master Prompt vs keputusan terkunci (perlu keputusan pemilik sebelum Phase 1)

| # | Master Prompt | Keputusan terkunci repo | Dampak |
|---|---|---|---|
| K1 | §17 Payment mendukung **Deposit/DP + sisa bayar**, status `Partially Paid` | **D-27 LOCKED: transfer manual penuh, bukti wajib, tanpa DP/milestone** | Master tidak boleh mengimplementasikan DP tanpa supersede D-27 secara eksplisit |
| K2 | §3 Empat kategori awal (Analisis & Strategi, AI Applications, AI Automation, UMKM & Business Support) | Katalog pemilik 12 kategori (Ebook s.d. Google Bisnis & Maps); Supabase membaca kategori dari DB | Tidak ada konflik teknis bila kategori diperlakukan sebagai data; seed demo 12 kategori adalah data contoh, bukan hardcode jalur Supabase |
| K3 | §23 RBAC 10 role dengan permission per modul | **D-08 LOCKED: MVP Admin-only** (satu role aktif; `operator` disiapkan tidak aktif) | RBAC penuh adalah item pasca-MVP atau keputusan baru; fondasi `profiles.role` sudah siap diperluas |
| K4 | §1/§7/§8 Form & konfigurasi dinamis penuh oleh admin | MVP terkunci memakai field per kategori hardcoded (Ebook/Undangan/Website baru dibangun) + inquiry | Phase 1 Master pada dasarnya **menggantikan** pola ini; keputusan migrasi pola lama→template dinamis diperlukan agar pekerjaan kategori tidak terbuang |
| K5 | §13 Status order tunggal 16 nilai (termasuk Processing/Production/Shipped) | **D-28 LOCKED: status order/pembayaran/pengerjaan/pengiriman/request terpisah** | Daftar Master harus dipetakan ke dimensi D-28, bukan menggantikan tanpa keputusan |
| K6 | §17 Payment gateway sebagai modul Phase 2 | **D-06 OPEN/future: gateway bukan scope sekarang**; manual penuh dulu (D-27) | Phase 2 dipecah: manual verification dulu, gateway kemudian |
| K7 | §21 Pelanggan aplikasi berlangganan tanpa login; akun aplikasi pasca-transaksi | Konsisten dengan D-08/D-24 (guest) | Tidak konflik; subscription tetap Phase 4 Master |

> **Catatan superseding (2026-12-11, ditambahkan pasca-audit — temuan tabel di atas tidak diubah):**
> Pemilik telah memutuskan pada checkpoint Phase 1: **K4 = migrasi bertahap** ke Form Builder
> (fallback lama + dual-run dipertahankan) → **D-32 LOCKED**; **taksonomi produk diperluas pada
> Phase 1** (butir §8(b) di bawah; label checkpoint “K7”, berbeda dari baris K7 tabel ini) → **D-31 LOCKED**;
> **K3 ditegaskan tetap D-08 Admin-only** (bukan keputusan RBAC baru). K1 tetap D-27 LOCKED dan
> K5 tetap D-28 LOCKED. Rujukan kanonik: `DECISION_LOG.md` (D-31, D-32) dan `PHASE_1_BACKEND_DESIGN.md`.
> Status audit pada §7–§8 di bawah adalah potret saat audit ditulis.

## 8. Rencana implementasi (usulan, bertahap — belum dimulai)

Fondasi yang sudah ada **tidak dibuat ulang**; teknologi tidak diganti. Urutan mengikuti
Master §33 yang dipetakan ke tahapan yang sudah terkunci di `ROADMAP.md`:

- **Gerbang 0 — Fondasi nyata (prasyarat semua fase).** Pemilik membuat project Supabase +
  `.env` lokal; terapkan `0001–0008`; deploy `create-inquiry`; admin pertama; isi katalog
  `published`; uji RLS (TC-15..18/27..33). Tanpa gerbang ini tidak ada klaim backend nyata.
  *(Sama dengan Tahap 1 `ROADMAP.md`.)*
- **Phase 1 — Core Foundation (Master §33).** Perluas fondasi yang ada: (a) putuskan K1–K7;
  (b) product/sales/fulfillment type eksplisit + template produk berversi; (c) Dynamic Form
  Builder (`form_templates/versions/fields/conditions/submissions/answers`) dengan migrasi
  bertahap dari `inquiryFields` hardcoded dan `message` teks; (d) variasi produk + pricing
  rules + kalkulasi server; (e) package builder multi-produk; (f) RBAC bertahap di atas
  `profiles.role` (permission per modul tetap di backend/RLS). *(≈ Tahap 1–2 `ROADMAP.md`.)*
- **Phase 2 — Order & Transaction.** `customers` (guest, tanpa login), `orders` + items +
  snapshot harga/form, invoice, pembayaran manual terverifikasi (D-27; gateway menyusul
  per K6), storage privat + signed URL, tracking token (D-24), notifikasi event-driven
  (D-30; butuh provider D-20). *(≈ Tahap 2–7 `ROADMAP.md`.)*
- **Phase 3 — Operational.** Workflow builder berversi per produk, task assignment, vendor,
  shipping/resi manual, riwayat aktivitas. *(Bagian Tahap 5–6.)*
- **Phase 4 — Advanced.** AI management (kunci server-side), AI Applications, subscription/
  license/usage, AI Automation terpisah dari AI Applications. *(Belum ada di roadmap lama.)*
- **Phase 5 — Analytics & Optimization.** Metrik transaksi nyata (definisi eksplisit:
  order vs selesai, omzet vs margin), audit keamanan RLS/permission, optimasi. *(Tahap 8–10.)*

Setiap fase: implementasi → uji skenario §34 yang relevan → laporan §36 → keputusan lanjut.
Tidak ada fase yang diklaim selesai dari keberadaan halaman/UI semata.

## 9. File yang akan dibuat/diubah (rencana — belum dikerjakan)

| Fase | File utama (baru/diubah) |
|---|---|
| Gerbang 0 | `.env` lokal (milik pemilik, tidak di-commit); tidak ada perubahan kode wajib — verifikasi `docs/SUPABASE_SETUP_AND_VERIFICATION.md` |
| Phase 1 | `supabase/migrations/0009_*.sql` (templates/forms/variants/pricing/packages + perluasan enum produk), `src/lib/forms/*`, `src/lib/pricing/*`, seksi admin baru (`FormBuilder*`, `ProductTemplates*`, `Pricing*`, `Packages*`), perluasan `AdminProductForm.tsx`, penggantian bertahap `src/components/inquiryFields.ts` oleh konfigurasi API |
| Phase 2 | `supabase/migrations/0010_*.sql` (`customers`, `orders`, `payments`, `invoices`, `files`, `notification_*`), Edge Functions baru (create-order, payment-proof, order-tracking), `src/lib/orders/*`, `src/lib/payments/*`, halaman tracking tamu |
| Phase 3 | `supabase/migrations/0011_*.sql` (`workflow_*`, `vendors`, `shipments`, `tasks`), admin workflow/vendor/shipping |
| Phase 4 | `supabase/migrations/0012_*.sql` (`ai_*`, `subscriptions`, `licenses`, `usage_records`), adapter provider di Edge Functions, secret hanya di environment server |
| Phase 5 | Query analytics (view/agregasi terdefinisi), uji keamanan RLS/RBAC, hardening CI |

## Penegasan tahap ini

Audit ini **tidak** menerapkan migration, membuat project, mengubah kode/kategori yang
sudah berjalan (Ebook, Undangan & Desain, Website, slug), atau menjalankan langkah 2–7.
Hasil audit dan konflik K1–K7 adalah bahan keputusan pemilik sebelum Phase 1 dimulai.
