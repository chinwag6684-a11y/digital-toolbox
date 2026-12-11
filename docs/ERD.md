# ERD — Digital Toolbox (Phase 3)

**Status:** Spesifikasi teknis final untuk fondasi inquiry-first yang sudah dibangun (D-02 Supabase; D-05 kini SUPERSEDED sebagai keputusan scope) + diagram konseptual kedua untuk scope transaksional yang disetujui D-22 namun **belum diimplementasikan** (belum ada tabel/migration-nya). Rincian kolom, constraint, indeks, dan RLS: `DATABASE_SPECIFICATION.md`. Kontrak akses: `API_CONTRACT.md` dan `SECURITY_MATRIX.md`.

`auth.users` adalah tabel milik Supabase Auth dan **bukan** tabel aplikasi; `profiles.id` mereferensikannya. Diagram di bawah hanya memuat tabel aplikasi pada schema `public`.

```mermaid
erDiagram
    profiles {
        uuid id PK "FK -> auth.users.id"
        text display_name
        text role "customer | admin | operator (D-08 OPEN)"
        timestamptz created_at
        timestamptz updated_at
    }
    categories {
        uuid id PK
        text name
        text slug UK
        text description
        boolean is_active
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }
    products {
        uuid id PK
        uuid category_id FK
        text name
        text slug UK
        text short_description
        text description
        text product_type "saas | web_app | template | service"
        text[] target_industries
        text status "draft | published | archived"
        boolean featured
        timestamptz published_at
        timestamptz created_at
        timestamptz updated_at
    }
    product_plans {
        uuid id PK
        uuid product_id FK
        text name
        text billing_type "one_time | monthly | yearly | custom_quote"
        numeric price_amount
        text currency_code "default IDR (D-09 OPEN)"
        jsonb features
        int estimated_duration_days "wajib per paket (D-23); konseptual utk order"
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    inquiries {
        uuid id PK
        text reference_code UK
        uuid product_id FK
        uuid plan_id FK
        text contact_name
        text business_name
        text email
        text phone
        text message
        text status "new | contacted | qualified | proposal_sent | won | lost"
        uuid assigned_to FK
        timestamptz created_at
        timestamptz updated_at
    }
    inquiry_events {
        uuid id PK
        uuid inquiry_id FK
        uuid actor_id FK
        text old_status
        text new_status
        text note
        timestamptz created_at
    }

    categories ||--o{ products : "disusun dalam"
    products ||--o{ product_plans : "memiliki paket"
    products ||--o{ inquiries : "dirujuk oleh (opsional)"
    product_plans ||--o{ inquiries : "dirujuk oleh (opsional)"
    profiles ||--o{ inquiries : "ditugaskan (opsional)"
    profiles ||--o{ inquiry_events : "melakukan (actor, opsional = sistem)"
    inquiries ||--o{ inquiry_events : "memiliki riwayat"
```

## Aturan relasi dan penghapusan (ringkas)

Rincian normatif ada di `DATABASE_SPECIFICATION.md` §5.

| Relasi | Saat induk dihapus (hard delete — hanya operasi DB terencana, bukan UI) | Perilaku aplikasi |
|---|---|---|
| `categories → products` | `RESTRICT` — kategori berisi produk tidak dapat dihapus | Nonaktifkan kategori (`is_active=false`) atau arsipkan produknya |
| `products → product_plans` | `CASCADE` — paket tidak bermakna tanpa produk | Produk tidak dihapus dari UI; gunakan `status='archived'` |
| `products → inquiries` | `SET NULL` — inquiry historis tetap ada | Produk terarsip tetap terbaca sebagai konteks inquiry lama selama belum dihapus DB |
| `product_plans → inquiries` | `SET NULL` | Sama seperti di atas |
| `profiles → inquiries.assigned_to` | `SET NULL` | Profil tidak dihapus dari UI MVP |
| `profiles → inquiry_events.actor_id` | `SET NULL` | Riwayat tetap terbaca; actor kosong = sistem |
| `inquiries → inquiry_events` | `CASCADE` | Inquiry tidak dihapus dari UI MVP |
| `auth.users → profiles` | `CASCADE` (profil ikut terhapus) | Pengelolaan user hanya melalui Supabase Auth |

Produk/kategori yang pernah dirujuk inquiry **diarsipkan, tidak dihapus**, sesuai `DATA_MODEL.md` §2.

## Siklus status (state machine)

Status produk: `draft → published → archived` (arsip dapat kembali ke `draft` untuk revisi; hanya `published` yang terlihat publik).

Status inquiry (BRD_SRS §4): `new → contacted → qualified → proposal_sent → won | lost`. Perpindahan oleh siapa pun selain sistem dicatat `inquiry_events` oleh trigger (actor = pengguna login). Inquiry baru selalu lahir dengan event awal `old_status = NULL → new_status = 'new'`, actor NULL (sistem).

## Rancangan konseptual order & Request (2026-12-11 — keputusan terkunci, BELUM ADA TABEL)

Diagram kedua ini adalah rancangan untuk keputusan terkunci pemilik proyek (Alur A/B pada `ORDER_FLOWS_BY_CATEGORY.md`; D-22 s.d. D-30). Tidak ada migration, tabel, atau relasi berikut yang ada di `supabase/migrations/` saat ini, dan diagram ini **bukan** dasar pembuatan SQL langsung — spesifikasi `DATABASE_SPECIFICATION.md` harus diperbarui lebih dulu dan eksekusi mengikuti tahapan `ROADMAP.md`. Rincian entitas/status: `DATA_MODEL.md` §6.

```mermaid
erDiagram
    orders {
        uuid id PK
        text order_code UK "unik, ruang nama order"
        text source "catalog | request"
        uuid request_id FK "nullable; wajib bila source=request"
        uuid product_id FK "nullable (asal-request tanpa paket)"
        uuid plan_id FK "nullable"
        text product_name_snapshot
        text plan_name_snapshot
        numeric total_amount "IDR, dibekukan server"
        jsonb intake_data "form dibekukan saat order lahir"
        int estimated_duration_days_snapshot
        timestamptz estimated_completion_at "disetujui pelanggan (D-23)"
        timestamptz estimated_ship_at "khusus fisik"
        timestamptz estimated_arrival_at "hanya bila didukung data ekspedisi"
        text order_status "created|confirmed|completed|cancelled"
        text payment_status "unpaid|claimed|verified|failed"
        text work_status "queued|in_progress|awaiting_preview_approval|done"
        text delivery_status "not_sent|sent|delivered"
        timestamptz paid_at "hanya saat admin verifikasi"
        text access_token_hash "guest order (D-24)"
        timestamptz created_at
        timestamptz updated_at
    }
    payments {
        uuid id PK
        uuid order_id FK
        text method "bank_transfer (manual MVP)"
        numeric amount_expected
        numeric amount_received "nullable"
        text customer_claim "klaim pelanggan — bukan bukti lunas"
        uuid proof_file_id FK "wajib sebelum verifikasi (bukti transfer)"
        text rejection_reason "wajib bila pembayaran ditolak"
        uuid verified_by FK "FK -> profiles.id (admin)"
        timestamptz verified_at
        text note
        timestamptz created_at
        timestamptz updated_at
    }
    service_requests {
        uuid id PK
        text reference_code UK "unik, ruang nama request"
        text category_slug "salah satu 12 kategori katalog"
        text contact_name
        text email
        text phone
        text summary
        jsonb category_answers "pertanyaan khusus kategori"
        boolean consent_to_contact
        text request_status "received|reviewing|quotation_sent|approved_converted|rejected|expired"
        uuid assigned_to FK
        timestamptz created_at
        timestamptz updated_at
    }
    quotations {
        uuid id PK
        uuid request_id FK
        text scope_text
        numeric price_amount "IDR"
        int estimated_days
        text terms_text
        timestamptz valid_until
        text quotation_status "draft|sent|approved|rejected|expired"
        timestamptz approved_at
        timestamptz created_at
        timestamptz updated_at
    }
    order_events {
        uuid id PK
        uuid order_id FK
        uuid actor_id FK "nullable = sistem"
        text dimension "order|payment|work|delivery"
        text old_status
        text new_status
        text note
        timestamptz created_at
    }
    request_events {
        uuid id PK
        uuid request_id FK
        uuid quotation_id FK "nullable"
        uuid actor_id FK "nullable = sistem"
        text event_type
        text old_status
        text new_status
        text note
        timestamptz created_at
    }
    order_files {
        uuid id PK
        uuid order_id FK
        text kind "photo|reference|proof|result"
        text storage_path "bucket privat (metadata saja di DB)"
        text mime_type
        bigint size_bytes
        timestamptz created_at
    }
    shipments {
        uuid id PK
        uuid order_id FK
        text carrier
        text tracking_number
        timestamptz shipped_at
        timestamptz delivered_at
        text note
        timestamptz created_at
        timestamptz updated_at
    }
    order_notifications {
        uuid id PK
        uuid order_id FK "nullable bila request"
        uuid request_id FK "nullable bila order"
        text channel "wa|email"
        text template
        text status
        int attempts
        timestamptz next_retry_at
        timestamptz sent_at
        text error_code
    }

    products ||--o{ orders : "dibeli (opsional, snapshot membeku)"
    product_plans ||--o{ orders : "dipilih (opsional, snapshot membeku)"
    service_requests ||--o{ quotations : "memiliki penawaran"
    service_requests ||--o{ orders : "dikonversi setelah penawaran disetujui"
    orders ||--o{ payments : "pembayaran manual"
    orders ||--o{ order_events : "riwayat audit"
    service_requests ||--o{ request_events : "riwayat audit"
    orders ||--o{ order_files : "berkas privat"
    orders ||--o{ shipments : "pengiriman fisik (resi)"
    orders ||--o{ order_notifications : "notifikasi"
    service_requests ||--o{ order_notifications : "notifikasi request"
    profiles ||--o{ payments : "memverifikasi (admin)"
```

Catatan relasi konseptual:

- Snapshot pada `orders` adalah salinan teks/angka yang dibekukan server saat order lahir; FK ke `products`/`product_plans` hanya untuk integritas asal-usul dan boleh `SET NULL` bila katalog berubah (order historis tetap terbaca dari snapshot) — pola sama seperti `inquiries` pada diagram pertama.
- `service_requests → orders` hanya terjadi dari penawaran berstatus `approved`; tidak ada FK dari penawaran yang belum/tidak disetujui ke order.
- `payments.verified_by` terikat admin; `customer_claim` tidak pernah mengubah `payment_status` menjadi `verified`.
