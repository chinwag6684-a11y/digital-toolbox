# Data Model — Baseline MVP

**Status:** Konseptual; bukan migration final.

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
