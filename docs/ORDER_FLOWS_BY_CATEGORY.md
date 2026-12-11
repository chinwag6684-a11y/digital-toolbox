# Alur Pembelian per Kategori Produk — Requirement Captured

**Status:** REQUIREMENT CAPTURED (2026-12-11) — **belum masuk scope MVP**. Implementasi menunggu persetujuan pemilik proyek untuk mengaktifkan checkout (mengubah D-17).
**Sumber:** Permintaan pemilik proyek 2026-12-11.
**Konteks keputusan:** D-05 (inquiry-first) dan D-17 (order/pembayaran/unduhan di luar MVP) masih LOCKED. Dokumen ini mencatat arah masa depan agar tidak hilang, bukan klaim fitur yang sudah ada.

## 1. Prinsip

Setiap kategori produk/layanan memiliki **alur pemenuhan (fulfillment) yang berbeda**. Sistem tidak boleh memakai satu checkout generik untuk semua produk. Perbedaan mencakup:

1. **Data yang harus diisi pelanggan** (intake form) — berbeda per kategori.
2. **Pembayaran** — ada yang gratis, bayar penuh di awal, atau DP.
3. **Pemenuhan** — unduhan instan, produksi custom, atau pekerjaan proyek.
4. **Estimasi & tanggal paling lambat** — terutama produk cetak/custom.
5. **Notifikasi** — WhatsApp dan email pada setiap perubahan status penting.

## 2. Matriks alur per `orderFlow`

| `orderFlow` | Contoh produk | Intake pelanggan | Pembayaran | Pemenuhan | Notifikasi |
|---|---|---|---|---|---|
| `instant-download` | Ebook, template, dokumen | Form data pembeli (nama, email, WhatsApp) + persetujuan | Sesuai harga (atau gratis) | Link unduhan dikirim **segera** setelah data (dan pembayaran bila ada) terverifikasi | WA + email berisi link unduhan |
| `custom-design` | Undangan, identitas, konten, keynote | Wizard lengkap: varian, desain, bahan, jumlah, data acara, unggah foto/referensi | DP atau penuh | Produksi → QC → cetak → kirim | WA + email di tiap status; tanggal paling lambat dikirim |
| `website-app-automation` | Website, aplikasi, automation | Brief proyek: tujuan, fitur, referensi, domain/hosting, konten, target tanggal | Penawaran → DP → pelunasan per milestone | Pengerjaan bertahap + serah terima | WA + email untuk penawaran, milestone, serah terima |
| `analysis-consultation` | Audit digital, strategi, GBM | Form konsultasi + jadwal | Penawaran → bayar → jadwal | Sesi konsultasi + laporan | WA + email untuk jadwal dan hasil |

## 3. Detail alur yang diminta

### 3.1 Produk unduhan instan (contoh: ebook)

1. Pelanggan membuka detail produk → klik **Beli / Dapatkan**.
2. Mengisi form data: nama lengkap, email, nomor WhatsApp, (opsional) nama bisnis, dan centang persetujuan kontak.
3. Jika berbayar: pilih metode pembayaran dan selesaikan pembayaran. Jika gratis: langsung lanjut.
4. Sistem membuat **akses unduhan privat** (link aman, bukan URL publik permanen).
5. Sistem mengirim link ke **WhatsApp dan email** pelanggan, sekaligus menampilkannya di halaman sukses.
6. Status order: `pending_data → pending_payment (bila ada) → paid → delivered`.
7. Pelanggan dapat meminta kirim ulang link selama masa berlaku; admin dapat memicu ulang.

**Catatan keamanan:** link Google Drive mentah mudah dibagikan ulang. Opsi yang disarankan: Supabase Storage private bucket + signed URL berumur terbatas, atau file di Drive dengan akses terbatas dan link yang dipantau. Keputusan ada di D-21.

### 3.2 Produk custom/cetak (contoh: undangan)

Wizard bertahap, data disimpan sebagai draft agar bisa dilanjutkan:

1. **Pilih jenis undangan** — digital / cetak / keduanya.
2. **Pilih desain/tema** — dari katalog tema atau referensi pelanggan.
3. **Pilih bahan & spesifikasi cetak** — jenis kertas, ukuran, laminasi, jumlah.
4. **Data acara** — nama mempelai, tanggal, lokasi, adat/tema, teks undangan, susunan acara, info tambahan.
5. **Unggah berkas** — foto (opsional/wajib sesuai desain), logo, referensi desain. Format dan ukuran dibatasi.
6. **Ringkasan & estimasi** — tampilkan total, **estimasi selesai produksi**, dan **tanggal paling lambat dikirim**.
7. **Pembayaran** — DP atau penuh; bukti transfer diunggah bila transfer manual.
8. **Produksi** — status: `submitted → awaiting_payment → in_production → qc → ready_to_ship → shipped → delivered`.
9. **Notifikasi WA + email** pada setiap status, termasuk saat undangan dikirim setelah cetak.

**Wajib ditampilkan sebelum bayar:** daftar data yang kurang, konsekuensi revisi, dan tanggal paling lambat. Tanggal dihitung dari SLA produksi + ekspedisi, ditampilkan dalam **Asia/Jakarta (WIB)**.

## 4. Notifikasi

| Pemicu | Kanal | Isi minimal |
|---|---|---|
| Order dibuat | WA + email | Kode order, produk, langkah berikutnya |
| Pembayaran diterima | WA + email | Status bayar, estimasi |
| Data kurang / perlu revisi | WA + email | Daftar data yang diminta |
| Masuk produksi | WA + email | Estimasi selesai |
| Selesai produksi / siap kirim | WA + email | Nomor resi / jadwal kirim |
| Terkirim / selesai | WA + email | Konfirmasi + tautan unduhan (bila digital) |
| Link unduhan kedaluwarsa | email | Cara meminta ulang |

Kebutuhan keputusan:
- Penyedia WhatsApp (D-20): Meta WhatsApp Cloud API, gateway lokal (Fonnte/WABLAS), atau lain.
- Email transaksional: Resend/Supabase SMTP/penyedia lain.
- Persetujuan pelanggan (consent) disimpan bersama order; patuhi batas frekuensi dan opt-out.
- Log tidak boleh memuat isi pesan/PII berlebih.

## 5. Usulan model data (future, bukan migration aktif)

Tabel baru di luar §2 `DATABASE_SPECIFICATION.md` saat ini:

- `orders` — `id`, `order_code`, `product_id`, `plan_id`, `customer_name`, `email`, `phone`, `status`, `total_amount`, `currency_code` (IDR), `intake_data jsonb`, `estimated_ready_at`, `latest_delivery_at`, `paid_at`, `delivered_at`, `access_token_hash`, `created_at`, `updated_at`.
- `order_events` — append-only: `order_id`, `actor_id`, `old_status`, `new_status`, `note`, `created_at`.
- `order_files` — `order_id`, `kind` (photo/reference/proof), `storage_path`, `mime_type`, `size_bytes`, `created_at` (bucket private).
- `order_notifications` — `order_id`, `channel` (wa/email), `template`, `status`, `sent_at`, `error_code`.
- `product_order_schema` (opsional) — definisi field intake per produk/kategori dalam JSONB agar admin dapat mengubah tanpa deploy; validasi tetap di server.

## 6. Usulan kontrak API (future)

- `POST /rest/v1/orders` atau Edge Function `create-order` — validasi intake sesuai `orderFlow`, hitung harga **di server**, buat `order_code`.
- `POST /functions/v1/order-upload` — unggah berkas ke bucket private dengan validasi tipe/ukuran.
- `POST /functions/v1/order-notify` — kirim WA/email (dipanggil internal setelah event).
- `GET /orders/:code?token=...` — pelanggan melihat status via token acak (tanpa akun penuh, lihat D-24).
- Admin: ubah status, isi resi, tanggal, dan kirim ulang notifikasi — tercatat di `order_events`.

## 7. Acceptance criteria (draft)

- **OF-01** Ebook: setelah form valid (dan pembayaran bila ada), link unduhan terkirim ke WA + email dan tampil di halaman sukses.
- **OF-02** Link unduhan memakai akses privat/berumur terbatas; akses kedaluwarsa dapat dikirim ulang.
- **OF-03** Undangan: wizard menyimpan draft; pelanggan tidak bisa bayar sebelum field wajib lengkap.
- **OF-04** Undangan: ringkasan menampilkan bahan, jumlah, estimasi selesai, dan tanggal paling lambat (WIB).
- **OF-05** Setiap perubahan status order menghasilkan event audit dan notifikasi WA + email.
- **OF-06** Harga dan total dihitung server; klien tidak dapat mengubah harga.
- **OF-07** Berkas pelanggan tersimpan privat; tidak ada URL publik permanen.
- **OF-08** Admin dapat melihat antrean order per status, detail intake, berkas, dan riwayat.
- **OF-09** Tidak ada PII di log; consent tersimpan.
- **OF-10** Alur berbeda per `orderFlow` tidak saling bocor (ebook tidak meminta bahan cetak; undangan tidak langsung mengirim file).

## 8. Keputusan yang dibutuhkan

| ID | Topik | Usulan | Status |
|---|---|---|---|
| D-20 | Penyedia notifikasi WhatsApp | Meta WhatsApp Cloud API atau gateway lokal; kredensial hanya di server | OPEN |
| D-21 | Mekanisme kirim produk digital | Supabase Storage private + signed URL (utama); Drive link hanya fallback | OPEN |
| D-22 | Aktivasi checkout/pembayaran | Mengubah D-17 setelah D-06, legal, dan operasional jelas | OPEN |
| D-23 | SLA produksi & tanggal paling lambat | Admin mengisi per produk; sistem menghitung tanggal WIB | OPEN |
| D-24 | Akses pelanggan | Guest order via `order_code` + token acak; akun penuh pasca-MVP | OPEN |

## 9. Pemetaan backlog (future)

| ID | Pekerjaan | Bergantung pada |
|---|---|---|
| IMP-12 | Skema order + migration + RLS + Edge Function `create-order` | D-22, project Supabase |
| IMP-13 | Intake form dinamis per `orderFlow` (ebook vs undangan vs brief) | IMP-12 |
| IMP-14 | Unggah berkas privat + signed URL unduhan | IMP-12, D-21 |
| IMP-15 | Notifikasi WA + email + template + retry | IMP-12, D-20 |
| IMP-16 | Admin order queue: status, resi, tanggal, kirim ulang | IMP-12..IMP-15 |
| IMP-17 | Uji end-to-end alur beli per kategori + security review | semua di atas |

## 10. Pertanyaan terbuka untuk pemilik proyek

1. Ebook: apakah berbayar, gratis, atau keduanya? Jika berbayar, metode pembayaran apa?
2. Link unduhan: wajib Google Drive, atau boleh Supabase Storage selama aman?
3. Undangan: DP berapa persen, dan SLA produksi + ekspedisi berapa hari?
4. Notifikasi WA: apakah sudah punya nomor/provider, atau perlu rekomendasi?
5. Apakah checkout ini menggantikan inquiry-first untuk kategori tertentu, atau berjalan berdampingan (inquiry untuk custom, checkout untuk instan)?
