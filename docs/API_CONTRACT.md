# API & Integration Contract — Digital Toolbox (Phase 3)

**Status:** Final untuk fondasi inquiry-first **yang sudah dibangun** pada platform Supabase (D-02; D-05 kini SUPERSEDED sebagai keputusan scope — fondasi inquiry tetap dipertahankan sebagai kode berjalan, bukan lagi definisi scope MVP). Schema data: `DATABASE_SPECIFICATION.md`. Hak akses: `SECURITY_MATRIX.md`.
**Catatan scope:** Kontrak terimplementasi di dokumen ini terbatas pada MVP inquiry-first (fondasi yang sudah dibangun; D-05/D-17 kini SUPERSEDED hanya sebagai keputusan scope). Keputusan pemilik 2026-12-11 mengunci rancangan order katalog langsung + Request Layanan + pembayaran manual penuh (§8) — **belum ada endpoint, tabel, atau fungsi untuk ketiganya**, dan §8 tidak boleh dibaca sebagai kontrak yang sudah berlaku atau sudah terimplementasi; eksekusi mengikuti tahapan `ROADMAP.md`. Backend untuk semua fase adalah Supabase tunggal (D-29 LOCKED). Draft lama `OPENAPI_CONTRACT.yaml` yang memuat Orders/Downloads berstatus future dan bukan acuan implementasi.

## 1. Prinsip

- Satu pola akses data per modul: bacaan katalog publik dan CRUD admin melalui **PostgREST** dengan RLS; pembuatan inquiry melalui **satu Edge Function** `create-inquiry` (validasi server, anti-spam, reference code). Tidak mencampur akses tanpa batas.
- Validasi input di server untuk semua aksi yang mengubah data atau memerlukan otorisasi. Validasi client hanya untuk UX dan tidak pernah dipercaya.
- Response/error konsisten (§5). Tidak mengekspos secret, stack trace, atau pesan error database mentah ke pengguna.
- Klien tidak pernah mengirim `role`, `status` inquiry, `reference_code`, `assigned_to`, atau harga — semua ditetapkan/ diverifikasi server.
- Aksi pembuatan inquiry aman terhadap pengiriman ganda (§4).

## 2. Permukaan API

Base URL environment: `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (publishable; aman di browser **hanya karena RLS aktif**). `SUPABASE_SERVICE_ROLE_KEY` hanya ada di Edge Functions/secret manager dan tidak pernah masuk bundle frontend (D-13).

### 2.1 Bacaan publik (PostgREST, anon key, RLS membatasi)

| Operasi | Endpoint PostgREST | Catatan |
|---|---|---|
| Daftar kategori aktif | `GET /rest/v1/categories?is_active=eq.true&order=sort_order.asc` | Hanya field publik |
| Daftar produk published | `GET /rest/v1/products?status=eq.published&select=id,name,slug,short_description,product_type,featured,category_id&order=published_at.desc` | Filter sektor opsional: `target_industries=cs.{umkm}` |
| Detail produk by slug | `GET /rest/v1/products?status=eq.published&slug=eq.:slug&select=...` | Produk draft/archived mengembalikan tidak ditemukan |
| Paket aktif milik produk published | `GET /rest/v1/product_plans?is_active=eq.true&product_id=eq.:id&order=created_at.asc` | `custom_quote` tampil sebagai label konsultasi, bukan Rp0 |

Pencarian teks katalog dilakukan di client atas hasil query di atas untuk MVP (katalog kecil); bila katalog membesar, pencarian dipindah ke parameter/indeks server sebagai pekerjaan terpisah — bukan tebakan endpoint saat ini.

### 2.2 Autentikasi admin (Supabase Auth)

- Login admin memakai Supabase Auth (`signInWithPassword`) dari halaman `/admin/login`. Pendaftaran publik **nonaktif** pada MVP (user dibuat admin melalui Supabase Dashboard); tidak ada halaman register publik.
- Sesi dikelola Supabase Auth di klien; otorisasi data **selalu** diputuskan RLS di server berdasarkan `profiles.role` — bukan berdasarkan tampilan UI.
- Logout = `signOut` Supabase Auth.

### 2.3 CRUD admin (PostgREST, token user login, RLS admin)

| Operasi | Endpoint | Akses |
|---|---|---|
| CRUD kategori | `POST/PATCH/DELETE /rest/v1/categories/...` (DELETE hanya bila tidak ada produk — FK RESTRICT) | Admin (D-08 untuk operator) |
| CRUD produk + paket | `POST/PATCH /rest/v1/products/...`, `POST/PATCH /rest/v1/product_plans/...` | Admin |
| Daftar inquiry (filter status/pencarian) | `GET /rest/v1/inquiries?status=eq.:status&order=created_at.desc` | Admin (operator per D-08) |
| Ubah status/penugasan inquiry | `PATCH /rest/v1/inquiries?id=eq.:id` body `{status?, assigned_to?}` | Admin (operator per D-08); trigger mencatat `inquiry_events` |
| Riwayat inquiry | `GET /rest/v1/inquiry_events?inquiry_id=eq.:id&order=created_at.asc` | Admin (operator per D-08) |

**Implementasi workflow (2026-12-11, IMP-09):** karena `inquiries` tidak memiliki kolom catatan dan `inquiry_events` bersifat append-only (INSERT hanya lewat trigger), perubahan status + catatan + penugasan dari UI admin dikirim melalui RPC `public.admin_update_inquiry(p_inquiry_id, p_status, p_note, p_assign_to, p_clear_assignee)` (migration `0005_inquiry_workflow.sql`, `SECURITY DEFINER`, hanya `authenticated` + `is_admin()`). RPC menitipkan catatan pada setting transaksi `app.inquiry_note`; trigger `record_inquiry_event()` mencatat satu event beraktor berisi status lama/baru dan catatan. PATCH langsung ke `inquiries` tetap tersedia untuk status/penugasan saja (tanpa catatan).

### 2.4 Pembuatan inquiry (Edge Function)

`POST /functions/v1/create-inquiry`

Request (JSON):

```json
{
  "product_id": "uuid atau null",
  "plan_id": "uuid atau null",
  "contact_name": "Budi Santoso",
  "business_name": "Toko Berkah",
  "email": "budi@contoh.id",
  "phone": "+6281200000000",
  "message": "Saya ingin konsultasi kebutuhan kasir untuk 3 cabang.",
  "website": "",
  "idempotency_key": "uuid dari klien"
}
```

- `website` adalah honeypot anti-spam: harus kosong; bila terisi, fungsi menjawab seolah berhasil tanpa menyimpan (respons 201 generik) agar bot tidak belajar.
- `product_id`/`plan_id` opsional. Bila terisi, fungsi memverifikasi: produk berstatus `published` dan kategori aktif; paket aktif dan milik produk tersebut. Gagal verifikasi → error validasi (bukan menyimpan data yatim).
- Bidang wajib: `contact_name`, `email`, `message`. Panjang maks: nama 100, bisnis 150, email 254, phone 30, pesan 2000. Format email divalidasi server (RFC praktis via regex + trim/lowercase untuk pencocokan).
- Sukses → `201`:

```json
{ "reference_code": "INQ-20261211-7K2P9X", "status": "new" }
```

- Fungsi menyisipkan `inquiries` (status `new`, `assigned_to` NULL) + event awal dalam satu transaksi, memakai service role setelah seluruh validasi lulus.
- Rate limiting: per alamat IP **dan** per email — maksimal 5 pembuatan per jam per kunci (implementasi pencatatan di database/Edge Function store dipilih saat implementasi; perilaku kontraknya ditetapkan di sini). Pelanggaran → `429`.
- Deduplikasi submit ganda: tombol submit dinonaktifkan klien selama proses; server menolak pembuatan identik (email+produk+hash pesan sama) dalam jendela 5 menit dengan mengembalikan reference code yang sudah ada bila `idempotency_key` sama persis, atau `409` bila kunci berbeda tetapi konten identik. Tujuan: tidak ada inquiry ganda dari dobel klik/retry jaringan.

## 3. Konvensi

- ID UUID; timestamp ISO 8601 UTC.
- Error selalu berbentuk §5 — tidak ada respons mentah PostgREST yang diteruskan apa adanya ke UI publik.
- Pagination daftar admin memakai parameter PostgREST standar (`limit`/`offset`); klien tidak pernah menerima PII pengguna lain.
- CORS hanya untuk origin frontend yang terdaftar (production + localhost development).

## 4. Keamanan endpoint

- Anon key bersifat publishable; seluruh perlindungan bacaan publik bertumpu pada RLS yang diuji (DT-005). Kegagalan RLS = kebocoran data — diperlakukan sebagai insiden kritis (R-03).
- `service_role` hanya di Edge Function `create-inquiry`. Tidak ada Edge Function lain pada MVP kecuali kebutuhan terbukti.
- Semua log operasional membuang PII berlebih; `message` inquiry tidak ditulis ke log aplikasi.

## 5. Format error

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Alamat email belum benar. Periksa kembali lalu kirim ulang.", "fields": { "email": ["Format email belum benar."] } } }
```

| HTTP | `code` | Makna |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Input tidak valid (pesan per field berbahasa Indonesia) |
| 401 | `UNAUTHORIZED` | Belum login |
| 403 | `FORBIDDEN` | Login ada, role tidak berhak |
| 404 | `NOT_FOUND` | Produk tidak ada/tidak published, atau inquiry tidak ditemukan |
| 409 | `DUPLICATE` | Submit ganda terdeteksi (§2.4) |
| 429 | `RATE_LIMITED` | Terlalu sering mengirim |
| 500 | `INTERNAL_ERROR` | Kegagalan server generik (tanpa detail) |

## 6. Integrasi eksternal

Pembayaran, email, WhatsApp, analytics, dan AI **belum diaktifkan** — tidak ada yang berjalan hari ini. Perbedaannya kini tegas: pembayaran manual terverifikasi admin serta notifikasi WhatsApp/email berbasis event backend adalah **scope MVP yang sudah disetujui (D-22/D-27/D-30) namun belum diimplementasikan** (rancangan §8; provider D-20 belum tersedia, payment gateway bukan scope sekarang/D-06), sedangkan analytics/AI tetap di luar kontrak ini. Sebelum integrasi apa pun: tentukan use case dan pemilik data, periksa ToS/biaya/batas, simpan secret di server, sediakan timeout/retry terbatas + fallback manual, dan perbarui dokumen ini beserta `DECISION_LOG.md`. AI tidak boleh menetapkan status pembayaran/order dalam rancangan mana pun.

## 7. Pemetaan dari draft lama

`docs/OPENAPI_CONTRACT.yaml` (draft pra-audit) tidak lagi menjadi acuan: endpoint Orders/Downloads di dalamnya adalah draft lama yang **tidak dipakai** (bukan karena order di luar scope — kebutuhan order kini disetujui sebagai scope MVP oleh D-22 dan dirancang ulang pada §8 dokumen ini, dengan pembayaran manual penuh + bukti wajib + verifikasi admin, bukan skema draft lama); skema `Product` di dalamnya tidak sinkron dengan tipe kode, dan security scheme session cookie lama digantikan Supabase Auth + RLS (D-02/D-16). File tersebut dipertahankan sebagai arsip draft sampai diputuskan untuk dihapus/diarsipkan pada Phase 4.

## 8. Rancangan kontrak order katalog, Request Layanan & pembayaran manual (BELUM DIIMPLEMENTASIKAN)

> Bagian ini adalah rancangan konseptual untuk keputusan terkunci pemilik proyek 2026-12-11 (`ORDER_FLOWS_BY_CATEGORY.md`, `DATA_MODEL.md` §6, `ERD.md` diagram kedua; D-21 s.d. D-30). **Tidak ada endpoint, tabel, Edge Function, bucket, atau kredensial berikut yang tersedia hari ini.** Jangan mengimplementasikan nama/parameter di bawah sebagai fakta; nama final diputuskan pada spesifikasi implementasi Tahap 2–7 `ROADMAP.md` terhadap project Supabase nyata.

| Operasi konseptual | Aktor | Prinsip kontrak |
|---|---|---|
| Buat order katalog (Alur A) | Pelanggan (anon, Edge Function) | Validasi intake per `orderFlow`/kategori di server; hitung harga, estimasi (dari `estimated_duration_days` paket, D-23), dan bekukan snapshot di server; `order_code` unik; idempotency key + dedupe + rate limit (pola §2.4); respons hanya kode + instruksi transfer + ringkasan termasuk estimasi selesai |
| Buat Request Layanan (Alur B) | Pelanggan (anon, Edge Function) | Kontak + ringkasan + consent + jawaban kategori; nomor referensi request (bukan order); tanpa harga/tagihan; dedupe + rate limit; tidak menerima kata sandi/API key/secret apa pun |
| Kirim penawaran | Admin (RLS) | Ruang lingkup, harga, estimasi, ketentuan, masa berlaku; tercatat di audit request |
| Setujui penawaran | Pelanggan (token tautan request, mekanisme final pada implementasi) | Hanya penawaran `sent` yang dapat disetujui; persetujuan melahirkan order + snapshot (termasuk estimasi yang disetujui) + instruksi transfer manual penuh; penolakan/kedaluwarsa menutup tanpa order |
| Klaim & bukti pembayaran | Pelanggan (unggah bukti tervalidasi + konfirmasi WA berkode order di luar sistem) | Bukti transfer **wajib** dan tersimpan privat; klaim saja **bukan** bukti lunas; tidak ada endpoint publik yang melunaskan |
| Verifikasi / tolak pembayaran | **Admin saja** (RLS/RPC) | Satu-satunya transisi ke `verified`/`paid_at` setelah review bukti; penolakan wajib `rejection_reason` terstruktur + notifikasi perbaikan; semua tercatat audit (aktor, waktu, nominal, alasan) |
| Perbarui pengerjaan/pengiriman & jadwal | Admin (RLS) | Empat dimensi status (§DATA_MODEL 6.2) berubah independen; perubahan estimasi/jadwal wajib alasan + memicu notifikasi; tanggal tiba hanya dari data ekspedisi; setiap perubahan tercatat di `order_events`; resi dicatat di `shipments` |
| Berkas pelanggan & hasil | Pelanggan via Edge Function unggah tervalidasi; admin baca | Bucket privat; unduh hanya signed URL berumur terbatas; hasil digital dikirim via email + WhatsApp setelah pembayaran terverifikasi (D-21); tidak ada URL publik permanen |
| Status order tamu | Pelanggan dengan `order_code` + token (D-24 LOCKED 2026-12-11) | Baca-saja per order; token 128-bit+ dari server, hanya hash (mis. SHA-256) yang disimpan — token plaintext hanya ditampilkan sekali saat order dibuat, tidak pernah di log/URL yang dibagikan; tanpa akun pelanggan (D-08); tidak ada endpoint baca order lain. Implementasi halaman status = Tahap 2 `ROADMAP.md` (belum berjalan) |
| Notifikasi | Sistem internal setelah event status backend | WhatsApp pada setiap perubahan status penting; email untuk bukti order & penyerahan file; log pengiriman + retry terbatas; secret provider hanya di Edge Function; provider belum tersedia (D-20) sehingga tidak ada pengiriman yang diklaim/dipalsukan; AI tidak menetapkan status |

Format error, idempotency, dan konvensi §3/§5 berlaku sama untuk rancangan ini bila kelak diimplementasikan.
