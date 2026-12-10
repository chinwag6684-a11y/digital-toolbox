# ERD — Digital Toolbox (Phase 3)

**Status:** Spesifikasi teknis final untuk MVP inquiry-first (D-02 Supabase, D-05). Rincian kolom, constraint, indeks, dan RLS: `DATABASE_SPECIFICATION.md`. Kontrak akses: `API_CONTRACT.md` dan `SECURITY_MATRIX.md`.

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
