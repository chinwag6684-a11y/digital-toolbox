# DATABASE_SPECIFICATION — Digital Toolbox (Phase 3)

**Status:** Spesifikasi final untuk migration pertama. Platform: **Supabase PostgreSQL** (D-02 LOCKED). Model konseptual: `DATA_MODEL.md`; diagram: `ERD.md`; hak akses per tabel: `SECURITY_MATRIX.md`.
**Prinsip:** jangan membuat tabel tanpa kebutuhan bisnis yang jelas. Enam tabel di bawah adalah seluruh schema MVP. Tabel subscription/invoice/payment dibuat hanya setelah D-06 diputus.

## 1. Konvensi umum

- Schema `public`; ekstensi `pgcrypto` untuk `gen_random_uuid()`.
- Primary key UUID (`uuid NOT NULL DEFAULT gen_random_uuid()`).
- Semua timestamp `timestamptz` disimpan UTC, ditampilkan Asia/Jakarta (D-10 masih PROPOSED; penyimpanan UTC mengikuti NFR-08).
- Uang memakai `numeric(14,2)` — bukan float, bukan integer rupiah — dengan `currency_code` terpisah.
- Setiap tabel aplikasi memiliki `created_at timestamptz NOT NULL DEFAULT now()` dan `updated_at ...` (kecuali `inquiry_events` yang hanya `created_at`). `updated_at` diperbarui trigger `set_updated_at()` pada UPDATE.
- `slug` dan `reference_code` unik; slug hanya huruf kecil, angka, dan strip (`^[a-z0-9]+(-[a-z0-9]+)*$`).
- RLS **aktif di semua tabel** sejak migration pertama. Tidak ada tabel yang terekspos tanpa policy.

## 2. Definisi tabel

### 2.1 `profiles`
Profil aplikasi untuk setiap user Supabase Auth. Satu baris per user.

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | `uuid` | PK; FK → `auth.users(id) ON DELETE CASCADE` |
| `display_name` | `text NOT NULL` | 1–100 karakter |
| `role` | `text NOT NULL DEFAULT 'customer'` | CHECK `role IN ('customer','admin','operator')` |
| `created_at`, `updated_at` | `timestamptz NOT NULL DEFAULT now()` | `updated_at` via trigger |

Pembuatan baris: trigger `on_auth_user_created` pada `auth.users` menyisipkan profil dengan `display_name` dari metadata `full_name` (fallback email) dan role default `customer`. User publik **tidak dapat** mengubah `role`-nya sendiri (policy §6; role hanya diubah admin melalui dashboard/SQL terkontrol). Upgrade role admin pertama dilakukan manual pada setup awal (DT-004) — tidak ada jalur self-service.

### 2.2 `categories`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `text NOT NULL` | 1–100 karakter |
| `slug` | `text NOT NULL UNIQUE` | Pola slug di §1; dibuat dari nama oleh admin |
| `description` | `text NULL` | |
| `is_active` | `boolean NOT NULL DEFAULT true` | Kategori nonaktif tidak tampil publik |
| `sort_order` | `integer NOT NULL DEFAULT 0` | Urutan tampil katalog |
| `created_at`, `updated_at` | `timestamptz` | |

Indeks: `UNIQUE(slug)`, `INDEX(is_active, sort_order)`.

### 2.3 `products`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | `uuid` | PK |
| `category_id` | `uuid NOT NULL` | FK → `categories(id) ON DELETE RESTRICT` |
| `name` | `text NOT NULL` | 1–150 karakter |
| `slug` | `text NOT NULL UNIQUE` | Dipakai URL publik `/produk/:slug` |
| `short_description` | `text NOT NULL` | Ringkasan kartu katalog |
| `description` | `text NOT NULL` | Konten detail (teks; tanpa HTML mentah dari publik) |
| `product_type` | `text NOT NULL` | CHECK `IN ('saas','web_app','template','service')` |
| `target_industries` | `text[] NOT NULL DEFAULT '{}'` | MVP: array teks bebas terkontrol (mis. `umkm`,`manufaktur`). Tabel relasi terpisah **ditunda** sampai kebutuhan filter sektor terbukti kuat (mengikuti `DATA_MODEL.md` §1) |
| `status` | `text NOT NULL DEFAULT 'draft'` | CHECK `IN ('draft','published','archived')` |
| `featured` | `boolean NOT NULL DEFAULT false` | Untuk seksi produk unggulan beranda |
| `published_at` | `timestamptz NULL` | Diisi aplikasi/trigger saat pertama menjadi `published`; wajib terisi bila `status='published'` (CHECK) |
| `created_at`, `updated_at` | `timestamptz` | |

Indeks: `UNIQUE(slug)`, `INDEX(category_id)`, `INDEX(status, featured, published_at DESC)`, `INDEX(target_industries)` GIN (filter sektor).

### 2.4 `product_plans`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | `uuid` | PK |
| `product_id` | `uuid NOT NULL` | FK → `products(id) ON DELETE CASCADE` |
| `name` | `text NOT NULL` | Nama paket (mis. "Dasar", "Usaha") |
| `billing_type` | `text NOT NULL` | CHECK `IN ('one_time','monthly','yearly','custom_quote')` |
| `price_amount` | `numeric(14,2) NULL` | Wajib terisi dan `>= 0` untuk selain `custom_quote`; **NULL khusus untuk `custom_quote`** (dibedakan dari harga nol oleh CHECK + UI) |
| `currency_code` | `text NOT NULL DEFAULT 'IDR'` | CHECK panjang 3; default mengikuti D-09 yang telah terkunci (IDR untuk MVP) — nilai selain IDR tidak dijanjikan di UI MVP |
| `features` | `jsonb NOT NULL DEFAULT '[]'` | Daftar fitur paket (array string). Field yang sering difilter tidak boleh JSON — MVP tidak memfilter fitur |
| `is_active` | `boolean NOT NULL DEFAULT true` | |
| `created_at`, `updated_at` | `timestamptz` | |

Indeks: `INDEX(product_id, is_active)`. Constraint relasi (divalidasi aplikasi/Edge Function saat inquiry): `plan.product_id` harus sama dengan `inquiry.product_id` bila keduanya terisi.

### 2.5 `inquiries`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | `uuid` | PK |
| `reference_code` | `text NOT NULL UNIQUE` | Dibuat server (Edge Function), format `INQ-YYYYMMDD-XXXXXX` (6 karakter alfanumerik tak ambigu); tidak diterima dari klien |
| `product_id` | `uuid NULL` | FK → `products(id) ON DELETE SET NULL` |
| `plan_id` | `uuid NULL` | FK → `product_plans(id) ON DELETE SET NULL` |
| `contact_name` | `text NOT NULL` | 1–100 karakter |
| `business_name` | `text NULL` | Maks 150 karakter |
| `email` | `text NOT NULL` | Format email divalidasi server di Edge Function; disimpan apa adanya (bukan kunci akses publik) |
| `phone` | `text NULL` | Maks 30 karakter; format bebas terkontrol server |
| `message` | `text NOT NULL` | 10–2000 karakter (divalidasi server) |
| `status` | `text NOT NULL DEFAULT 'new'` | CHECK `IN ('new','contacted','qualified','proposal_sent','won','lost')`; publik tidak dapat mengatur |
| `assigned_to` | `uuid NULL` | FK → `profiles(id) ON DELETE SET NULL` |
| `created_at`, `updated_at` | `timestamptz` | |

Indeks: `UNIQUE(reference_code)`, `INDEX(status, created_at DESC)` (antrean admin), `INDEX(product_id)`, `INDEX(assigned_to, status)`, `INDEX(email)` (pencarian admin; bukan untuk publik).

### 2.6 `inquiry_events`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | `uuid` | PK |
| `inquiry_id` | `uuid NOT NULL` | FK → `inquiries(id) ON DELETE CASCADE` |
| `actor_id` | `uuid NULL` | FK → `profiles(id) ON DELETE SET NULL`; NULL = sistem |
| `old_status` | `text NULL` | Nilai status lama; NULL hanya untuk event pembuatan |
| `new_status` | `text NOT NULL` | CHECK sama dengan enum status inquiry |
| `note` | `text NULL` | Catatan internal; tidak pernah terekspos publik |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` | Tanpa `updated_at` (append-only) |

Indeks: `INDEX(inquiry_id, created_at)`.

Trigger `inquiries_status_event`: `AFTER UPDATE OF status, assigned_to ON inquiries` — menyisipkan event dengan `actor_id = auth.uid()` (NULL bila dipanggil service role), `old/new_status`, dan `note` dari `NEW` internal bila ada. Pembuatan inquiry oleh Edge Function menyisipkan event awal (`NULL → 'new'`, actor NULL) dalam transaksi yang sama. Penugasan tanpa perubahan status tetap tercatat sebagai event (new_status = status saat ini) agar audit assignment lengkap.

## 3. Relasi (ringkasan FK)

`products.category_id → categories` RESTRICT · `product_plans.product_id → products` CASCADE · `inquiries.product_id/plan_id → products/product_plans` SET NULL · `inquiries.assigned_to → profiles` SET NULL · `inquiry_events.inquiry_id → inquiries` CASCADE · `inquiry_events.actor_id → profiles` SET NULL · `profiles.id → auth.users` CASCADE.

## 4. Fungsi dan trigger bersama

- `set_updated_at()` — trigger `BEFORE UPDATE` untuk tabel bertimestamp (kecuali `inquiry_events`).
- `handle_new_user()` — trigger `AFTER INSERT` pada `auth.users` → insert `profiles`.
- `is_admin()` / `is_operator_or_admin()` — fungsi `SECURITY DEFINER` membaca `profiles.role` untuk user login saat ini; dipakai policy agar tidak ada rekursi RLS. Ketersediaan role `operator` mengikuti D-08 yang telah terkunci (Admin-only untuk MVP): fungsi dibuat sejak awal, policy operator **tidak aktif** pada MVP dan ditandai sesuai matriks.

## 5. Aturan penghapusan dan pengarsipan

1. UI/aplikasi **tidak melakukan hard delete** pada `categories`, `products`, `inquiries`. Penghentian dilakukan lewat `is_active=false` / `status='archived'` / status inquiry.
2. Hard delete hanya operasi DBA terencana (perbaikan data, permintaan penghapusan data pelanggan) dengan backup terlebih dahulu; perilaku FK pada §3/ERD berlaku.
3. `product_plans` dinonaktifkan (`is_active=false`), bukan dihapus, bila pernah dirujuk inquiry.
4. `inquiry_events` tidak pernah dihapus/diupdate oleh aplikasi (append-only).

## 6. Row Level Security (ringkasan normatif)

Matriks lengkap: `SECURITY_MATRIX.md`. Policy wajib sejak migration pertama:

- `categories`: SELECT publik bila `is_active`; tulis hanya admin.
- `products`: SELECT publik bila `status='published'`; tulis hanya admin.
- `product_plans`: SELECT publik bila `is_active` **dan** produk induk `published`; tulis hanya admin.
- `profiles`: SELECT sendiri; UPDATE profil sendiri terbatas (`display_name` saja — `role` diblokir policy/trigger); manajemen role hanya admin.
- `inquiries`: **tidak ada policy SELECT publik**; INSERT hanya service role (Edge Function); SELECT/UPDATE admin (operator sesuai D-08).
- `inquiry_events`: SELECT admin (operator sesuai D-08); INSERT hanya trigger/service role.

## 7. Storage

Tidak ada bucket dibuat untuk MVP inquiry (form tanpa unggahan berkas publik, mengikuti `SECURITY_PRIVACY.md` §4). Bucket private direncanakan hanya bila kebutuhan bisnis file pelanggan disetujui (D-11); bucket publik untuk media produk adalah pekerjaan pasca-MVP. Keputusan ini menghindari permukaan serangan unggahan sejak awal.

## 8. Migration plan

Urutan migration Supabase (sekali pakai, dapat diulang di environment dev baru):

| Urutan | Isi | Gate |
|---|---|---|
| `0001_init` | Ekstensi `pgcrypto`, fungsi `set_updated_at`, `is_admin`, `is_operator_or_admin`; tabel `profiles` + trigger `handle_new_user`; RLS profiles | — |
| `0002_catalog` | `categories`, `products`, `product_plans` + indeks + trigger `updated_at` + RLS katalog | — |
| `0003_inquiries` | `inquiries`, `inquiry_events`, trigger event inquiry, indeks, RLS inquiry | Status lifecycle §5 ERD disetujui |
| `0004_policies` | Penyelesaian policy lintas tabel + verifikasi akses per matriks | `SECURITY_MATRIX.md` disetujui (termasuk D-08) |

- Seed: **tidak ada seed produk produksi** dari data demo (aturan proyek: data demo bukan data produksi). Setup awal hanya membuat user admin pertama melalui Supabase Dashboard (DT-004) dan mengangkat role-nya menjadi `admin` secara terkontrol. Katalog produksi diisi admin melalui panel setelah bisnis final.
- Rollback: migration bersifat forward-only; kegagalan di tengah migration ditangani dengan memperbaikinya sebagai migration `000x_fix` baru. Perubahan destruktif pada environment berdata wajib didahului backup/export (NFR-10) dan persetujuan eksplisit.
- Verifikasi pasca-migration (DT-005): skrip uji akses per role pada `TEST_STRATEGY.md` §2 skenario 1–7 dijalankan terhadap project dev sebelum policy dianggap selesai.

## 9. Di luar schema ini (sengaja ditunda)

`subscriptions`, `invoices`, `entitlements`, `coupons`, komentar/testimoni, dan tabel analitik — tetap memerlukan kebutuhan bisnis tertulis dan pembaruan dokumen ini sebelum dibuat. Catatan keselarasan 2026-12-11: `orders` dan `payments` **tidak lagi sekadar ditunda** — keduanya adalah scope MVP yang telah disetujui (D-22/D-27: order katalog + pembayaran transfer manual penuh) namun **belum ada tabel/migration-nya**; rancangan konseptualnya di `DATA_MODEL.md` §6 dan pembangunannya mengikuti Tahap 2–4 `ROADMAP.md`.
