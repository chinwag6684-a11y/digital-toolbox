# Alur Pembelian per Kategori Produk — Requirement Aktif (Order Katalog & Request Layanan)

**Status:** KEBUTUHAN AKTIF PEMILIK PROYEK (2026-12-11) — **rancangan konseptual; belum diimplementasikan**. Tidak ada tabel order/request, endpoint order, upload, pembayaran, atau notifikasi yang berjalan hari ini (bukti: `FEATURE_MATRIX.md` klasifikasi 3–4).
**Sumber:** Permintaan pemilik proyek 2026-12-11 (memperbarui requirement captured sebelumnya).
**Konflik keputusan (dicatat, tidak dihapus):** D-05 (inquiry-first) dan D-17 (order/pembayaran/unduhan di luar MVP) masih berstatus LOCKED, sedangkan kebutuhan aktif ini mengarahkan order katalog langsung + Request Layanan. Keduanya **belum boleh diimplementasikan** sampai D-17 disupersede formal dan backend/database dikonfirmasi ulang (D-25 s.d. D-29 di `DECISION_LOG.md`). Dokumen ini tidak menghapus riwayat keputusan lama.

## 1. Prinsip

Setiap kategori produk/layanan memiliki **alur pemenuhan (fulfillment) yang berbeda**. Sistem tidak boleh memakai satu checkout generik untuk semua produk. Perbedaan mencakup:

1. **Data yang harus diisi pelanggan** (intake form) — berbeda per kategori.
2. **Pembayaran** — ada yang gratis, bayar penuh di awal, atau DP.
3. **Pemenuhan** — unduhan instan, produksi custom, atau pekerjaan proyek.
4. **Estimasi & tanggal paling lambat** — terutama produk cetak/custom.
5. **Notifikasi** — WhatsApp dan email pada setiap perubahan status penting.
6. **Tanpa konfirmasi ulang untuk katalog** — admin tidak meminta persetujuan ulang atas order, harga, atau brief yang telah disetujui pelanggan sebelum order dibuat. Hubungi pelanggan hanya bila data wajib tidak ada/tidak valid/perlu diperjelas. Pengecualian sempit: persetujuan **pratinjau akhir desain cetak sebelum produksi** (bila dicantumkan jelas pada produk) — itu persetujuan hasil, bukan konfirmasi ulang pembelian.
7. **Request bukan order** — tidak menimbulkan tagihan; order hanya lahir dari produk katalog yang dibeli atau dari penawaran Request yang disetujui pelanggan.
8. **Pembayaran manual terverifikasi admin** — transfer bank manual; klik pelanggan/pesan WhatsApp **tidak pernah** menandai lunas. Gateway adalah tahap berikutnya (D-06).
9. **Status terpisah** — status order, pembayaran, pengerjaan, dan pengiriman adalah empat dimensi berbeda; satu status tidak mewakili banyak hal.
10. **Tidak ada secret lewat form** — form tidak boleh meminta kata sandi, API key, token, atau kredensial apa pun (termasuk untuk AI Automation dan Google Bisnis). Akses pihak ketiga hanya melalui mekanisme aman yang dijelaskan setelah kontak, bila benar-benar diperlukan.
11. **AI tidak menentukan status bisnis** — AI/automasi tidak boleh menetapkan status pembayaran atau order; penetapan lunas hanya tindakan admin berdasarkan bukti transfer.

## 2. Matriks alur per `orderFlow`

| `orderFlow` | Contoh produk | Intake pelanggan | Pembayaran | Pemenuhan | Notifikasi |
|---|---|---|---|---|---|
| `instant-download` | Ebook, template, dokumen | Form data pembeli (nama, email, WhatsApp) + persetujuan | Sesuai harga (atau gratis) | Link unduhan dikirim **segera** setelah data (dan pembayaran bila ada) terverifikasi | WA + email berisi link unduhan |
| `custom-design` | Undangan, identitas, konten, keynote | Wizard lengkap: varian, desain, bahan, jumlah, data acara, unggah foto/referensi | DP atau penuh | Produksi → QC → cetak → kirim | WA + email di tiap status; tanggal paling lambat dikirim |
| `website-app-automation` | Website, aplikasi, automation | Brief proyek: tujuan, fitur, referensi, domain/hosting, konten, target tanggal | Penawaran → DP → pelunasan per milestone | Pengerjaan bertahap + serah terima | WA + email untuk penawaran, milestone, serah terima |
| `analysis-consultation` | Audit digital, strategi, GBM | Form konsultasi + jadwal | Penawaran → bayar → jadwal | Sesi konsultasi + laporan | WA + email untuk jadwal dan hasil |

## 2A. Dua alur pemesanan yang wajib dibedakan

### Alur A — Order katalog langsung (produk/jasa sudah ada di etalase)

1. Pelanggan memilih produk/paket → mengisi form singkat sesuai produk → melihat ringkasan harga, data, estimasi, dan ketentuan → menyetujui ringkasan → sistem membuat order (dengan snapshot produk/paket/harga/data) + kode order.
2. Pelanggan transfer manual sesuai instruksi → mengonfirmasi ke WhatsApp dengan kode order.
3. Admin memeriksa transfer → menandai pembayaran terverifikasi (aksi admin saja) → pekerjaan **langsung diproses** berdasarkan data form.
4. Admin tidak meminta konfirmasi ulang atas pembelian/brief yang sudah disetujui. Kontak hanya untuk data wajib yang tidak ada/tidak valid/perlu diperjelas, atau persetujuan pratinjau cetak (§1.6).
5. Permintaan di luar ruang lingkup paket diarahkan ke **Request Layanan** (Alur B), bukan ditahan sebagai order katalog dan bukan diminta persetujuan ulang di dalam order.

### Alur B — Request Layanan (kebutuhan tidak ada di etalase)

1. Tombol **Request Layanan** tersedia pada setiap kategori. Form meminta nama, email, WhatsApp, ringkasan kebutuhan, persetujuan dihubungi, ditambah pertanyaan khusus kategori. Tenggat, anggaran, dan lampiran bersifat opsional kecuali memang diperlukan kategori.
2. Sistem menerbitkan nomor referensi request. Status awal request terpisah dari status order.
3. Admin meninjau → mengirim ruang lingkup, harga, estimasi, dan ketentuan (penawaran).
4. Pelanggan menyetujui penawaran → **baru** dibuat order + instruksi transfer manual.
5. Pelanggan transfer → admin verifikasi → pekerjaan dimulai. Request yang tidak disetujui/tidak dilanjutkan tidak pernah menjadi order dan tidak menimbulkan tagihan.
6. Konversi request→order hanya dari penawaran yang disetujui; persetujuan dan isi penawaran disimpan sebagai bagian snapshot order asal-request.

Kedua alur memakai infrastruktur bersama yang dirancang (order, pembayaran manual, fulfillment, notifikasi) tetapi **titik masuk dan syarat lahirnya order berbeda**: A lahir dari persetujuan ringkasan katalog; B lahir dari persetujuan penawaran.

## 2B. Field minimum per kategori (12) — order katalog dan Request Layanan

Kategori mengikuti katalog aktual repo (`src/data/products.ts` `CATEGORIES`: 12 kategori + filter "Semua" yang bukan jenis produk). Kategori **bukan** alur fulfillment — setiap produk tetap membawa `orderFlow` sendiri (§2). Field di bawah adalah minimum relevan; jangan meminta data berlebihan. Field umum kedua alur: nama, email, WhatsApp, persetujuan kontak.

| Kategori | A. Order katalog — field minimum khas produk | B. Request Layanan — field minimum khas kategori | Hasil fulfillment |
|---|---|---|---|
| Ebook | Nama, email, WhatsApp (produk siap pakai) | Topik, target pembaca, tujuan, format | Unduhan privat (email + WA) |
| Undangan & Desain | Jenis acara/desain, pilihan desain, data acara/teks, foto bila diperlukan; untuk cetak: bahan/warna, jumlah, alamat pengiriman | Sama, plus variasi di luar katalog tema/paket | File digital; atau produksi cetak + pencatatan resi |
| Website | Tujuan, halaman/fitur dalam paket, konten, referensi, status domain | Kebutuhan di luar paket (fitur/halaman tambahan) | Website selesai diserahkan |
| Aplikasi | Masalah yang diselesaikan, fungsi, pengguna aplikasi | Fungsi di luar paket contoh | Aplikasi selesai diserahkan |
| Presentasi & Slide | Topik, tujuan, jumlah slide, tenggat, bahan tersedia | Topik/gaya/jumlah di luar paket | File presentasi digital |
| Prompt & AI Tools | Tugas yang ingin dibantu, alat AI, format/hasil diinginkan | Tugas/alat di luar paket | File/hasil prompt digital |
| Konten & Medsos | Platform, jenis usaha/akun, tujuan, jumlah konten, gaya, aset tersedia | Jumlah/platform/kebutuhan di luar paket | File konten digital |
| Dokumen & Legalitas Dasar | Jenis dokumen, tujuan, informasi yang perlu dimuat | Kebutuhan dokumen di luar template paket | File dokumen digital. **Batas:** jangan mengklaim nasihat/pengesahan hukum |
| Identitas & Mockup | Bidang usaha, aset diminta, nama/teks, gaya visual | Aset di luar paket tetap | File digital/siap cetak. **Batas:** tidak termasuk pencetakan/pengiriman fisik kecuali paket cetak dinyatakan |
| AI Automation | Proses berulang, alat yang digunakan, pemicu, hasil diharapkan | Proses di luar paket | Otomatisasi berfungsi diserahkan. **Batas:** tanpa kata sandi/API key/secret lewat form |
| Analisis & Strategi | Tujuan usaha/produk, masalah utama, kanal, data tersedia | Fokus audit di luar paket | Laporan/konsultasi |
| Google Bisnis & Maps | Nama/kategori usaha, lokasi/area layanan, status profil, kebutuhan | Kebutuhan optimasi profil di luar paket | Laporan/konsultasi/optimasi profil. **Batas:** tanpa kata sandi Google; akses aman dijelaskan bila perlu |

## 3. Detail alur yang diminta

### 3.1 Produk unduhan instan (contoh: ebook)

1. Pelanggan membuka detail produk → klik **Beli / Pesan** (Alur A) atau mengisi **Request Layanan** bila kebutuhan di luar paket (Alur B).
2. Mengisi form data: nama lengkap, email, nomor WhatsApp, (opsional) nama bisnis, dan centang persetujuan kontak.
3. Melihat dan menyetujui ringkasan (produk/paket, harga, data, estimasi, ketentuan) → order dibuat dengan snapshot (§5). Tidak ada langkah konfirmasi ulang oleh admin setelah ini.
4. Jika berbayar: pelanggan **transfer manual** berdasarkan instruksi, lalu mengonfirmasi melalui WhatsApp dengan kode order. Konfirmasi pelanggan **bukan** bukti lunas.
5. Admin memeriksa transfer dan menandai pembayaran terverifikasi. Setelah itu sistem membuat **akses unduhan privat** (link aman, bukan URL publik permanen) dan mengirimkannya ke **WhatsApp dan email** pelanggan, sekaligus menampilkannya di halaman sukses.
6. Status terpisah (§5A): status order, status pembayaran, status pengerjaan (file siap), dan status pengiriman (terkirim) dicatat serta diaudit masing-masing. Pelanggan dapat meminta kirim ulang link selama masa berlaku; admin dapat memicu ulang.

**Catatan keamanan:** link Google Drive mentah mudah dibagikan ulang. Opsi yang disarankan: Supabase Storage private bucket + signed URL berumur terbatas, atau file di Drive dengan akses terbatas dan link yang dipantau. Keputusan ada di D-21.

### 3.2 Produk custom/cetak (contoh: undangan)

Wizard bertahap, data disimpan sebagai draft agar bisa dilanjutkan:

1. **Pilih jenis undangan** — digital / cetak / keduanya.
2. **Pilih desain/tema** — dari katalog tema atau referensi pelanggan.
3. **Pilih bahan & spesifikasi cetak** — jenis kertas, ukuran, laminasi, jumlah.
4. **Data acara** — nama mempelai, tanggal, lokasi, adat/tema, teks undangan, susunan acara, info tambahan.
5. **Unggah berkas** — foto (opsional/wajib sesuai desain), logo, referensi desain. Format dan ukuran dibatasi.
6. **Ringkasan & estimasi** — tampilkan total, **estimasi selesai produksi**, dan **tanggal paling lambat dikirim**.
7. **Pembayaran** — transfer manual (penuh, atau DP/pelunasan hanya bila ketentuan paket menyatakan demikian — detail operasional pada D-27). Pelanggan mengonfirmasi via WhatsApp dengan kode order; admin memverifikasi transfer. Bukti transfer hanya diminta bila operasional memerlukannya dan disimpan privat.
8. **Produksi** — dimensi status terpisah (§5A): pengerjaan `submitted → awaiting_preview_approval (khusus cetak bila dinyatakan) → in_production → qc → ready_to_ship`; pengiriman dicatat lewat resi sampai `delivered`.
9. **Notifikasi WA + email** pada setiap status penting, termasuk saat undangan dikirim setelah cetak.

**Wajib ditampilkan sebelum bayar:** daftar data yang kurang, konsekuensi revisi, dan tanggal paling lambat. Tanggal dihitung dari SLA produksi + ekspedisi, ditampilkan dalam **Asia/Jakarta (WIB)**. Persetujuan pratinjau akhir sebelum cetak hanya bila dinyatakan pada produk dan bukan konfirmasi ulang pembelian (§1.6).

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
- `orders` — `id`, `order_code` (unik), `source` (`catalog` | `request`), `request_id` (nullable bila dari Request), `product_id`, `plan_id`, data pelanggan (`customer_name`, `email`, `phone`), **snapshot** (§5A): `product_name_snapshot`, `plan_name_snapshot`, `unit_price_snapshot`, `total_amount`, `currency_code` (IDR), `intake_data jsonb` (jawaban form, dibekukan saat order dibuat), `estimated_ready_at`, `latest_delivery_at`, `order_status`, `payment_status`, `work_status`, `delivery_status`, `paid_at` (diisi hanya saat admin verifikasi), `delivered_at`, `access_token_hash`, `created_at`, `updated_at`.
- `payments` (manual) — `order_id`, `method` (`bank_transfer`), `amount_expected`, `amount_received` (nullable), `customer_claim` (referensi/kode yang dikonfirmasi pelanggan via WA, bukan bukti), `verified_by`, `verified_at`, `note`, `created_at`, `updated_at`. Status pembayaran tidak pernah diubah oleh pelanggan/AI.
- `service_requests` — `id`, `reference_code` (unik, terpisah dari `order_code`), `category_slug`, `contact_name`, `email`, `phone`, `summary`, `category_answers jsonb`, `consent_to_contact`, `request_status` (§5A), `assigned_to`, timestamps.
- `quotations` — `id`, `request_id`, `scope_text`, `price_amount`, `currency_code`, `estimated_days`, `terms_text`, `valid_until`, `quotation_status` (`draft|sent|approved|rejected|expired`), `approved_at`, timestamps. Hanya `approved` yang membuka pembuatan order.
- `order_events` — append-only audit: `order_id`, `actor_id` (nullable = sistem), `dimension` (`order|payment|work|delivery`), `old_status`, `new_status`, `note`, `created_at`.
- `request_events` — append-only audit request/penawaran: `request_id`, `quotation_id` (nullable), `actor_id`, `event_type`, `old_status`, `new_status`, `note`, `created_at`.
- `order_files` — `order_id`, `kind` (photo/reference/proof/result), `storage_path`, `mime_type`, `size_bytes`, `created_at` (bucket private; akses hanya via signed URL berumur terbatas).
- `shipments` — `order_id`, `carrier`, `tracking_number`, `shipped_at`, `delivered_at`, `note` (khusus fulfillment fisik; diisi admin).
- `order_notifications` — `order_id`/`request_id`, `channel` (wa/email), `template`, `status`, `sent_at`, `error_code`.
- `product_order_schema` (opsional) — definisi field intake per produk/kategori dalam JSONB agar admin dapat mengubah tanpa deploy; validasi tetap di server.

### 5A. Pemisahan status (konseptual)

Empat dimensi tidak boleh dicampur menjadi satu kolom status:

| Dimensi | Contoh nilai | Siapa yang mengubah |
|---|---|---|
| Status order | `created → confirmed → completed | cancelled` | Sistem saat dibuat; admin untuk cancel/complete |
| Status pembayaran | `unpaid → claimed → verified | failed` (`claimed` = pelanggan mengaku transfer, **bukan** lunas) | Sistem mencatat claim; **hanya admin** yang menetapkan `verified` |
| Status pengerjaan | `queued → in_progress → awaiting_preview_approval (cetak) → done` | Admin/sistem |
| Status pengiriman | `not_sent → sent → delivered` (digital = link terkirim; fisik = resi) | Sistem/admin |
| Status request | `received → reviewing → quotation_sent → approved_converted | rejected | expired` | Admin/sistem |
| Status penawaran | `draft → sent → approved | rejected | expired` | Admin mengirim; pelanggan menyetujui/menolak |

Snapshot order membekukan nama produk/paket, harga, data form, estimasi, dan ketentuan **saat order dibuat** (untuk Alur B: saat penawaran disetujui dan order lahir). Perubahan harga/desain produk sesudahnya tidak mengubah order yang sudah ada.

## 6. Usulan kontrak API (future — konseptual, belum ada endpoint)

Nama operasi berikut adalah **rancangan** untuk kesepakatan implementasi kelak; tidak ada endpoint ini yang tersedia hari ini dan tidak ada yang boleh diasumsikan sudah ada:

- Pembuatan order katalog: Edge Function `create-order` (atau RPC setara) — validasi intake sesuai `orderFlow`, hitung harga dan bekukan snapshot **di server**, buat `order_code`, cegah order ganda (idempotency + dedupe seperti inquiry), rate limit.
- Pembuatan Request Layanan: Edge Function `create-service-request` — validasi kontak/consent/jawaban kategori, nomor referensi request, dedupe + rate limit. Mengembalikan nomor referensi, bukan kode order.
- Penawaran: admin membuat/mengirim penawaran untuk request (ruang lingkup, harga, estimasi, ketentuan) → status tercatat di audit request.
- Persetujuan penawaran: pelanggan menyetujui → sistem membuat order asal-request + instruksi transfer manual. Penolakan/kedaluwarsa menutup request tanpa order.
- Klaim pembayaran pelanggan: pelanggan menyampaikan kode order via WhatsApp (di luar sistem) — admin mencatat `claimed`. **Verifikasi pembayaran** hanya aksi admin terpisah yang menetapkan `verified`; tidak ada endpoint publik yang melunaskan.
- `POST /functions/v1/order-upload` — unggah berkas ke bucket private dengan validasi tipe/ukuran.
- `POST /functions/v1/order-notify` — kirim WA/email (dipanggil internal setelah event; provider pada D-20).
- `GET /orders/:code?token=...` — pelanggan melihat status via token acak (tanpa akun penuh, lihat D-24).
- Admin: ubah status per dimensi, verifikasi pembayaran, isi resi, tanggal, dan kirim ulang notifikasi — tercatat di `order_events`.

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
- **OF-11** Order katalog tidak meminta konfirmasi ulang pembelian/brief kepada pelanggan; admin menghubungi hanya untuk data wajib yang kurang/tidak valid atau persetujuan pratinjau cetak yang dinyatakan pada produk.
- **OF-12** Pembayaran berstatus lunas hanya melalui verifikasi admin atas transfer manual; klik pelanggan, pesan WhatsApp, atau tindakan AI tidak pernah menetapkan lunas.
- **OF-13** Status order, pembayaran, pengerjaan, dan pengiriman dapat berubah independen dan masing-masing teraudit.
- **OF-14** Order menyimpan snapshot produk/paket/harga/data/estimasi/ketentuan saat dibuat; perubahan katalog sesudahnya tidak mengubah order lama.
- **OF-15** Request Layanan memiliki nomor referensi sendiri, tidak menimbulkan tagihan, dan hanya berubah menjadi order setelah penawarannya disetujui pelanggan.
- **OF-16** Form tidak pernah meminta kata sandi/API key/secret; kategori AI Automation dan Google Bisnis tetap dapat diselesaikan tanpa kredensial pelanggan di form.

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

Terjawab oleh kebutuhan aktif 2026-12-11: checkout katalog dan Request Layanan **berdampingan** (katalog = Alur A langsung; luar etalase = Alur B); pembayaran MVP = transfer manual terverifikasi admin.

Masih terbuka:

1. **Backend fase order (D-29):** konfirmasi ulang Supabase vs API eksternal/MySQL sebelum implementasi apa pun (bukti kode menunjuk Supabase; dokumen arsip root menunjuk yang lain).
2. Link unduhan: wajib Google Drive, atau boleh Supabase Storage selama aman? (D-21)
3. Undangan: DP berapa persen (bila ada), dan SLA produksi + ekspedisi berapa hari? (D-23/D-27)
4. Notifikasi WA: apakah sudah punya nomor/provider, atau perlu rekomendasi? Email transaksional memakai apa? (D-20)
5. Data operasional transfer manual: rekening tujuan yang ditampilkan ke pelanggan, format instruksi, dan bukti apa yang diminta admin sebelum verifikasi? (D-27)
6. Pengesahan formal: menyetujui supersede D-17/D-05 untuk scope order katalog + Request (D-25/D-26/D-22)?
