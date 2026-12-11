# Data Model — Baseline MVP

**Status:** Konseptual; bukan migration final. Difinalisasi pada Phase 2 (2026-12-11): entitas fondasi dipertahankan sesuai kode inquiry yang sudah dibangun; spesifikasi final (ERD, tipe kolom, constraint, indeks, RLS) disusun pada Phase 3 sebelum migration apa pun dibuat. Keputusan scope kini D-22 s.d. D-30 (D-05/D-17 SUPERSEDED): entitas transaksional pada §6 adalah rancangan yang disetujui namun **belum ada migration/tabelnya**.

## 1. Entitas awal
### categories
- id (UUID, PK)
- name
- slug (unique)
- description (nullable)
- is_active
- sort_order
- created_at, updated_at

### products
- id (UUID, PK)
- category_id (FK, nullable sesuai keputusan kategori)
- name
- slug (unique)
- short_description
- description/content
- product_type (mis. saas, web_app, template, service)
- target_industries (gunakan relasi terpisah bila perlu filter kuat)
- status (`draft`, `published`, `archived`)
- featured
- created_at, updated_at, published_at

### product_plans
- id (UUID, PK)
- product_id (FK)
- name
- billing_type (`one_time`, `monthly`, `yearly`, `custom_quote`)
- price_amount (numeric/decimal, nullable untuk custom quote)
- currency_code
- features (struktur terdefinisi; jangan gunakan JSON untuk field yang sering difilter)
- is_active
- created_at, updated_at

### inquiries
- id (UUID, PK)
- reference_code (unique)
- product_id (FK, nullable)
- plan_id (FK, nullable)
- contact_name
- business_name (nullable)
- email
- phone (nullable)
- message
- status
- assigned_to (nullable)
- created_at, updated_at

### inquiry_events
- id (UUID, PK)
- inquiry_id (FK)
- actor_id (nullable)
- old_status
- new_status
- note (nullable)
- created_at

### profiles
- id (UUID, PK, terkait auth user)
- display_name
- role (`customer`, `admin`, `operator`)
- created_at, updated_at

## 2. Prinsip data
- Gunakan UUID untuk identifier publik.
- Harga menggunakan numeric/decimal, bukan float.
- Slug dan reference_code harus unik.
- Timestamp disimpan konsisten dalam UTC.
- Produk yang sudah pernah dipesan/dirujuk sebaiknya diarsipkan, bukan dihapus permanen.
- PII dikumpulkan seminimal mungkin.
- Terapkan foreign key, index, constraint, dan RLS.
- Jangan menambahkan tabel hanya karena mungkin berguna kelak.

## 3. Belum termasuk MVP inquiry-first saat ini

Subscriptions, invoices, entitlements, tenant/workspace, usage metering, coupons, affiliate commissions, vendor payouts. Tambahkan hanya setelah model bisnis memerlukannya.

> **Catatan 2026-12-11:** `payments` disebut pada §3 versi lama sebagai future. Kebutuhan aktif pemilik (D-27) merancang pembayaran **manual** (bukan gateway) untuk order katalog & Request — entitas konseptualnya ada di §6 dokumen ini. Keduanya tidak bertentangan: gateway tetap future (D-06, bukan scope sekarang); transfer manual terverifikasi admin adalah scope MVP yang disetujui (D-22/D-27) dan **belum diimplementasikan** — eksekusi mengikuti Tahap 2–5 `ROADMAP.md`. Semua order berbayar dibayar penuh; tidak ada DP/milestone payment pada scope sekarang.

## 4. Gate sebelum migration
ERD final, aturan delete/archive, role matrix, status lifecycle, indeks, RLS matrix, dan strategi backup harus direview sebelum migration production.

## 5. Status implementasi hasil audit (2026-12-11)

Belum ada tabel database apa pun. Keadaan saat ini adalah data demo lokal di frontend:

| Entitas (dokumen ini) | Keadaan aktual | Catatan pemetaan |
|---|---|---|
| `categories` | Konstanta demo `CATEGORIES` di `src/data/products.ts` | Bentuk demo: union string `ProductCategory` + nama + ikon emoji; belum ada slug/is_active/sort_order/timestamp |
| `products` | Array demo `PRODUCTS` (22 produk, `isDemo: true`) | Bentuk demo berbeda: `category` string (bukan FK), `price` number (bukan numeric/decimal), `image` emoji (bukan media), tanpa slug/status published/timestamp. Pemetaan ke entitas final adalah pekerjaan Phase 3 |
| `product_plans` | Belum ada entitas; harga demo langsung di `Product.price`/`originalPrice` | Perlu keputusan Phase 3: apakah paket dibuat sebagai tabel terpisah sejak MVP inquiry, atau harga tunggal per produk untuk MVP |
| `inquiries` | **Belum ada** (tidak ada form, endpoint, atau tabel) | Entitas inti MVP inquiry-first (D-05) — dibangun pada Fase 2 roadmap |
| `inquiry_events` | **Belum ada** | Mengikuti `inquiries` |
| `profiles` | Simulasi demo saja (`DemoUser` role `admin`/`customer` di MSW) | Bentuk final mengikuti keputusan D-08 (terkunci: Admin-only untuk MVP) dan Supabase Auth (D-02) |

Implikasi: tipe `Product` demo tidak boleh disalin mentah menjadi schema. Phase 3 wajib memetakan field demo yang dipertahankan (nama, deskripsi, harga IDR, tag, alur layanan) ke kolom `products`/`product_plans` final dengan UUID, slug unik, status publikasi, dan timestamp UTC sesuai §1–§2.

## 6. Rancangan konseptual order & Request Layanan (2026-12-11 — BELUM ADA migration)

Bagian ini adalah desain konseptual untuk keputusan terkunci pemilik proyek (Alur A order katalog langsung; Alur B Request Layanan dengan penawaran; D-22 s.d. D-30). **Tidak ada tabel berikut di database mana pun hari ini**; rincian field mengikuti `ORDER_FLOWS_BY_CATEGORY.md` §5/§5A–§5C. Keputusan sudah terkunci, tetapi pembuatan migration tetap menuntut: spesifikasi kolom/constraint/indeks/RLS ditulis ulang di `DATABASE_SPECIFICATION.md` (termasuk `product_plans.estimated_duration_days` wajib per D-23) dan dijalankan mengikuti tahapan `ROADMAP.md` terhadap project Supabase nyata — penguncian keputusan tidak berarti schema sudah ada.

### 6.1 Entitas konseptual

| Entitas | Inti (konseptual) | Catatan kunci |
|---|---|---|
| `orders` | `order_code` unik, `source` (`catalog`/`request`), `request_id` nullable, FK produk/paket nullable (order asal-request dapat tanpa paket katalog), snapshot nama/harga/total IDR, `intake_data jsonb` dibekukan, estimasi yang disetujui (§6.4), empat kolom status terpisah (§6.2), `access_token_hash` | Snapshot = teks/angka yang disalin saat lahirnya order; FK tetap untuk integritas katalog tetapi snapshot yang menjadi kebenaran historis |
| `payments` | `order_id`, metode `bank_transfer` dibayar penuh, nominal ditagih/diterima, klaim pelanggan, `proof_file_id` **wajib sebelum verifikasi**, `rejection_reason` (wajib bila ditolak), `verified_by`/`verified_at` (admin), catatan | Satu order dapat memiliki catatan klaim; status bayar pada `orders.payment_status` hanya maju ke `verified` oleh admin setelah review bukti (§6.3) |
| `service_requests` | `reference_code` unik (ruang nama terpisah dari `order_code`), `category_slug`, kontak + consent, ringkasan, jawaban kategori `jsonb`, status request | Lahir dari form Request Layanan setiap kategori; inquiry generik saat ini bukan penggantinya |
| `quotations` | `request_id`, ruang lingkup, harga, estimasi, ketentuan, `valid_until`, status penawaran | Hanya `approved` yang boleh melahirkan order |
| `order_events` / `request_events` | Append-only: dimensi/event, status lama→baru, actor (null = sistem), catatan, waktu | Audit perubahan; tidak ada UPDATE/DELETE oleh aplikasi |
| `order_files` | `order_id`, jenis (`photo`/`reference`/`proof`/`result`), path storage privat, mime, ukuran | Metadata saja di DB; berkas di storage privat, akses signed URL berumur terbatas |
| `shipments` | `order_id`, kurir, nomor resi, waktu kirim/terima | Hanya fulfillment fisik (mis. undangan cetak); diisi admin |
| `order_notifications` | `order_id`/`request_id`, kanal WA/email, templat, status kirim, jumlah percobaan + `next_retry_at`, error | Dipicu hanya dari event status backend (D-30); log + retry terbatas; kegagalan tidak mengubah status bisnis; provider/kredensial belum tersedia (D-20) — tidak ada pengiriman palsu |

### 6.2 Status terpisah (tidak boleh dilebur)

- **Order:** `created → confirmed → completed | cancelled` (lahir hanya dari persetujuan ringkasan katalog Alur A atau penawaran disetujui Alur B).
- **Pembayaran:** `unpaid → claimed → verified | failed`. `claimed` dicatat sistem hanya setelah bukti transfer wajib diterima (klaim via WA berkode order tanpa bukti tidak mengubah status). `verified` hanya aksi admin setelah review bukti; penolakan mencatat `rejection_reason` terstruktur (nominal tidak sesuai, bukti tidak terbaca, indikasi tidak sah, rekening/nominal tujuan salah, bukti bukan milik order ini) dan memicu pemberitahuan perbaikan ke pelanggan. Klik/pesan pelanggan dan AI **tidak pernah** menetapkan `verified`.
- **Pengerjaan:** `queued → in_progress → awaiting_preview_approval → done` (`awaiting_preview_approval` hanya cetak yang menyatakannya di produk; itu persetujuan hasil desain, bukan pembelian).
- **Pengiriman:** `not_sent → sent → delivered` (digital: link privat terkirim; fisik: resi tercatat).
- **Request:** `received → reviewing → quotation_sent → approved_converted | rejected | expired`.
- **Penawaran:** `draft → sent → approved | rejected | expired`.

### 6.3 Hak akses & audit (konseptual, mengikuti `SECURITY_MATRIX.md`)

| Aktor | Order katalog | Request & penawaran | Pembayaran | Berkas |
|---|---|---|---|---|
| Anonim/pelanggan (guest) | Membuat order lewat Edge Function tervalidasi; melihat status lewat `order_code` + token acak (D-24); tidak dapat membaca order orang lain | Membuat request lewat Edge Function; menyetujui/menolak penawaran milik request-nya via tautan/token (mekanisme pada implementasi) | Mengklaim (menyampaikan kode order) — tidak dapat menetapkan status bayar | Mengunggah berkas milik order-nya via jalur tervalidasi; mengunduh hasil lewat signed URL berumur terbatas |
| Admin | Semua transisi status order/pengerjaan/pengiriman | Meninjau, mengirim penawaran | **Satu-satunya** yang menetapkan `verified` | Semua |
| AI/automasi | Tidak menetapkan status apa pun | Tidak menetapkan status apa pun | Dilarang menetapkan status bayar | Tidak ada akses berkas pelanggan |

Prinsip lintas entitas: validasi & hitung harga di server; pencegahan order ganda (idempotency key) + rate limit + dedupe seperti inquiry; consent komunikasi tersimpan; semua perubahan status teraudit append-only; PII (email/WA/alamat/bukti transfer) tidak masuk log aplikasi; tidak ada kredensial (kata sandi/API key) yang pernah disimpan dari form.

### 6.4 Estimasi paket & jadwal order (D-23)

- `product_plans.estimated_duration_days` wajib untuk setiap paket; harga tanpa estimasi tidak boleh terbit.
- Tanggal perkiraan selesai dihitung server dan ditampilkan **sebelum pembayaran**; hasil hitung saat order lahir dibekukan pada snapshot order (`estimated_duration_days_snapshot`, `estimated_completion_at`).
- Khusus fulfillment fisik (undangan cetak): snapshot juga memisahkan `estimated_ship_at` (perkiraan dikirim setelah produksi/QC) dan `estimated_arrival_at` — kolom terakhir hanya terisi bila didukung data ekspedisi; bila tidak, tetap kosong dan UI menyatakan tiba menyusul setelah resi.
- Perubahan jadwal oleh admin menulis alasan pada audit (`order_events` dimensi pengiriman/pengerjaan) dan memicu notifikasi (D-30); nilai estimasi awal tidak ditimpa diam-diam — riwayat perubahan tetap terbaca. Penjumlahan hari dilakukan dalam zona `Asia/Jakarta` untuk tampilan (D-10), penyimpanan UTC.
