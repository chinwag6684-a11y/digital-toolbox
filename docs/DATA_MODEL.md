# Data Model — Baseline MVP

**Status:** Konseptual; bukan migration final. Difinalisasi pada Phase 2 (2026-12-11): entitas dipertahankan sesuai scope MVP inquiry-first (D-05); spesifikasi final (ERD, tipe kolom, constraint, indeks, RLS) disusun pada Phase 3 sebelum migration apa pun dibuat.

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

## 3. Belum termasuk MVP
Subscriptions, invoices, payments, entitlements, tenant/workspace, usage metering, coupons, affiliate commissions, vendor payouts. Tambahkan hanya setelah model bisnis memerlukannya.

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
| `profiles` | Simulasi demo saja (`DemoUser` role `admin`/`customer` di MSW) | Bentuk final mengikuti keputusan D-08 (OPEN) dan Supabase Auth (D-02) |

Implikasi: tipe `Product` demo tidak boleh disalin mentah menjadi schema. Phase 3 wajib memetakan field demo yang dipertahankan (nama, deskripsi, harga IDR, tag, alur layanan) ke kolom `products`/`product_plans` final dengan UUID, slug unik, status publikasi, dan timestamp UTC sesuai §1–§2.
