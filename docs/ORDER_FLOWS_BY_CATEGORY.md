# Alur Pembelian per Kategori Produk — Requirement Aktif (Order Katalog & Request Layanan)

**Status:** KEPUTUSAN TERKUNCI PEMILIK PROYEK (2026-12-11) — **spesifikasi disetujui; belum diimplementasikan**. Tidak ada tabel order/request, endpoint order, upload bukti, pembayaran, atau notifikasi yang berjalan hari ini (bukti: `FEATURE_MATRIX.md` klasifikasi 3–4). Penguncian keputusan tidak boleh diklaim sebagai penyelesaian implementasi.
**Sumber:** Permintaan pemilik proyek 2026-12-11 (keputusan Supabase tunggal D-29, scope D-22/D-25/D-26/D-27/D-28/D-30, estimasi D-23, pengiriman D-21).
**Konflik keputusan (terselesaikan secara formal):** D-05 (inquiry-first) dan D-17 (order di luar MVP) kini berstatus **SUPERSEDED** oleh D-22/D-25/D-26/D-27 (lihat `DECISION_LOG.md`); riwayatnya dipertahankan, implementasi inquiry yang ada tidak dihapus. Backend tunggal yang terkunci adalah **MySQL + Express** (`server/src/`); backend Supabase dinyatakan SUPERSEDED untuk produksi. Implementasi tetap mengikuti tahapan berurutan pada `ROADMAP.md` (fondasi project lebih dulu).

## 1. Prinsip

Setiap kategori produk/layanan memiliki **alur pemenuhan (fulfillment) yang berbeda**. Sistem tidak boleh memakai satu checkout generik untuk semua produk. Perbedaan mencakup:

1. **Data yang harus diisi pelanggan** (intake form) — berbeda per kategori.
2. **Pembayaran** — transfer bank manual **dibayar penuh** dengan **bukti transfer wajib** dan verifikasi admin (D-27). Payment gateway hanya pengembangan berikutnya; tidak ada DP pada scope terkunci ini kecuali kelak diputuskan lain secara formal.
3. **Pemenuhan** — unduhan instan, produksi custom, atau pekerjaan proyek.
4. **Estimasi & tanggal paling lambat** — terutama produk cetak/custom.
5. **Notifikasi** — WhatsApp dan email pada setiap perubahan status penting.
6. **Tanpa konfirmasi ulang untuk katalog** — admin tidak meminta persetujuan ulang atas order, harga, atau brief yang telah disetujui pelanggan sebelum order dibuat. Hubungi pelanggan hanya bila data wajib tidak ada/tidak valid/perlu diperjelas. Pengecualian sempit: persetujuan **pratinjau akhir desain cetak sebelum produksi** (bila dicantumkan jelas pada produk) — itu persetujuan hasil, bukan konfirmasi ulang pembelian.
7. **Request bukan order** — tidak menimbulkan tagihan; order hanya lahir dari produk katalog yang dibeli atau dari penawaran Request yang disetujui pelanggan.
8. **Pembayaran manual terverifikasi admin** — transfer bank manual penuh; bukti transfer wajib; klik pelanggan/pesan WhatsApp **tidak pernah** menandai lunas, dan AI tidak boleh menetapkan status pembayaran/order. Gateway adalah tahap berikutnya (D-06).
9. **Status terpisah** — status order, pembayaran, pengerjaan, dan pengiriman adalah empat dimensi berbeda; satu status tidak mewakili banyak hal.
10. **Tidak ada secret lewat form** — form tidak boleh meminta kata sandi, API key, token, atau kredensial apa pun (termasuk untuk AI Automation dan Google Bisnis). Akses pihak ketiga hanya melalui mekanisme aman yang dijelaskan setelah kontak, bila benar-benar diperlukan.
11. **AI tidak menentukan status bisnis** — AI/automasi tidak boleh menetapkan status pembayaran atau order; penetapan lunas hanya tindakan admin berdasarkan bukti transfer.

## 2. Matriks alur per `orderFlow`

| `orderFlow` | Contoh produk | Intake pelanggan | Pembayaran | Pemenuhan | Notifikasi |
|---|---|---|---|---|---|
| `instant-download` | Ebook, template, dokumen | Form data pembeli (nama, email, WhatsApp) + persetujuan | Transfer manual **penuh** bila berbayar + **bukti transfer wajib**; admin verifikasi sebelum file dikirim (gratis: tanpa tahap ini) | Link unduhan privat dikirim setelah pembayaran terverifikasi (D-21) | WhatsApp pada setiap perubahan status penting; email untuk bukti order & penyerahan file |
| `custom-design` | Undangan, identitas, konten, keynote | Wizard lengkap: varian, desain, bahan, jumlah, data acara, unggah foto/referensi | Transfer manual **penuh** + **bukti wajib**; admin verifikasi **sebelum produksi dimulai** — tidak ada DP pada scope sekarang | Produksi → QC → cetak (pratinjau akhir bila dinyatakan produk) → kirim + resi | WhatsApp pada setiap perubahan status penting; email untuk bukti order & penyerahan file; estimasi produksi/kirim/tiba terpisah (D-23) |
| `website-app-automation` | Website, aplikasi, automation | Produk katalog: intake sesuai paket. Di luar katalog: brief proyek → **Alur B** (penawaran) | Penawaran disetujui (Alur B) → transfer manual **penuh** + **bukti wajib** → admin verifikasi sebelum pengerjaan dimulai — tidak ada DP/milestone payment pada scope sekarang | Pengerjaan dari data form/penawaran yang disetujui + serah terima | WhatsApp pada setiap perubahan status penting (termasuk penawaran & serah terima); email untuk bukti order & penyerahan file |
| `analysis-consultation` | Audit digital, strategi, GBM | Produk katalog: form sesuai paket. Di luar katalog: form konsultasi → **Alur B** | Penawaran disetujui (Alur B) → transfer manual **penuh** + **bukti wajib** → admin verifikasi sebelum sesi dijadwalkan | Sesi konsultasi + laporan | WhatsApp pada setiap perubahan status penting (termasuk jadwal); email untuk bukti order & penyerahan file |

> Catatan keselarasan 2026-12-11: kolom Pembayaran versi awal tabel ini memuat DP/milestone — **dihapus**. Semua order berbayar pada scope MVP yang disetujui (D-22/D-27) dibayar penuh sekali transfer manual dengan bukti wajib dan verifikasi admin sebelum pekerjaan dimulai. Payment gateway bukan scope sekarang (D-06, tahap berikutnya).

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
3. Melihat dan menyetujui ringkasan (produk/paket, harga, data, **estimasi selesai**, ketentuan) → order dibuat dengan snapshot (§5). Estimasi berasal dari estimasi wajib paket (D-23) dan ditampilkan **sebelum pembayaran**. Tidak ada langkah konfirmasi ulang oleh admin setelah ini.
4. Jika berbayar: pelanggan **transfer manual penuh** berdasarkan instruksi, mengunggah **bukti transfer (wajib)**, lalu mengonfirmasi melalui WhatsApp dengan kode order. Konfirmasi pelanggan **bukan** bukti lunas.
5. Admin me-review bukti transfer dan menandai pembayaran terverifikasi. Verifikasi gagal/bermasalah hanya melalui penolakan beralasan (§5B) — pekerjaan tidak dimulai dari klaim yang belum terverifikasi. Setelah terverifikasi, sistem membuat **akses unduhan privat** (link aman, bukan URL publik permanen) dan mengirimkannya ke **WhatsApp dan email** pelanggan, sekaligus menampilkannya di halaman sukses.
6. Status terpisah (§5A): status order, status pembayaran, status pengerjaan (file siap), dan status pengiriman (terkirim) dicatat serta diaudit masing-masing. Pelanggan dapat meminta kirim ulang link selama masa berlaku; admin dapat memicu ulang.

**Catatan keamanan:** link Google Drive mentah mudah dibagikan ulang. Opsi yang disarankan: Supabase Storage private bucket + signed URL berumur terbatas, atau file di Drive dengan akses terbatas dan link yang dipantau. Keputusan ada di D-21.

### 3.2 Produk custom/cetak (contoh: undangan)

Wizard bertahap, data disimpan sebagai draft agar bisa dilanjutkan:

1. **Pilih jenis undangan** — digital / cetak / keduanya.
2. **Pilih desain/tema** — dari katalog tema atau referensi pelanggan.
3. **Pilih bahan & spesifikasi cetak** — jenis kertas, ukuran, laminasi, jumlah.
4. **Data acara** — nama mempelai, tanggal, lokasi, adat/tema, teks undangan, susunan acara, info tambahan.
5. **Unggah berkas** — foto (opsional/wajib sesuai desain), logo, referensi desain. Format dan ukuran dibatasi.
6. **Ringkasan & estimasi** — tampilkan total, **estimasi tanggal selesai**, dan untuk undangan cetak tiga tanggal terpisah (D-23): estimasi selesai produksi, perkiraan tanggal dikirim, perkiraan tiba (lihat §5C).
7. **Pembayaran** — transfer manual **penuh** + **bukti transfer wajib**; pelanggan mengonfirmasi via WhatsApp dengan kode order; admin me-review bukti sebelum verifikasi (§5B). Tidak ada skema DP pada scope terkunci ini.
8. **Produksi** — dimensi status terpisah (§5A): pengerjaan `submitted → awaiting_preview_approval (khusus cetak bila dinyatakan) → in_production → qc → ready_to_ship`; pengiriman dicatat lewat resi sampai `delivered`.
9. **Notifikasi WA + email** pada setiap perubahan status penting (§4), termasuk saat undangan dikirim setelah cetak.

**Wajib ditampilkan sebelum bayar:** daftar data yang kurang, konsekuensi revisi, estimasi selesai, dan tanggal paling lambat bila relevan. Tanggal dihitung dari estimasi paket (D-23) + ekspedisi bila didukung data, ditampilkan dalam **Asia/Jakarta (WIB)**. Persetujuan pratinjau akhir sebelum cetak hanya bila dinyatakan pada produk (diinformasikan sebelum order) dan bukan konfirmasi ulang pembelian (§1.6).

## 4. Notifikasi (event-driven — D-30)

Notifikasi **dipicu dari event status backend** (transisi status yang tercatat di audit), bukan dari klik browser dan bukan dari tebakan AI. Setiap pengiriman memiliki log (`order_notifications`: kanal, templat, status, percobaan, waktu, error) dan mekanisme retry terbatas; kegagalan provider tidak mengubah status bisnis. Pelanggan menerima pembaruan **WhatsApp pada setiap perubahan status penting**; email dipakai untuk bukti order dan penyerahan file digital. Provider dan kredensial WhatsApp/email **belum tersedia** (D-20) — selama belum dipilih, tidak ada pengiriman yang diklaim aktif dan **pengiriman palsu dilarang**.

| Pemicu (event backend) | Kanal | Isi minimal |
|---|---|---|
| Order dibuat | WA + email | Kode order, produk, langkah berikutnya, instruksi transfer |
| Bukti transfer diterima (klaim) | WA | Status: menunggu verifikasi admin (**bukan** lunas) |
| Pembayaran terverifikasi | WA + email | Status bayar, estimasi mulai/selesai |
| Pembayaran ditolak (beralasan) | WA + email | Alasan penolakan + cara memperbaiki/mengirim ulang bukti (§5B) |
| Data kurang / perlu revisi | WA + email | Daftar data yang diminta |
| Masuk produksi | WA | Estimasi selesai |
| Jadwal berubah | WA + email | Tanggal baru + alasan perubahan (§5C) |
| Selesai produksi / siap kirim | WA | Nomor resi / jadwal kirim |
| Terkirim / selesai | WA + email | Konfirmasi + tautan unduhan terbatas (bila digital) |
| Link unduhan kedaluwarsa | email | Cara meminta ulang |

Kebutuhan integrasi (belum tersedia — D-20):
- Penyedia WhatsApp: Meta WhatsApp Cloud API, gateway lokal (Fonnte/WABLAS), atau lain; kredensial hanya di server/Edge Function.
- Email transaksional: Resend/Supabase SMTP/penyedia lain; kredensial hanya di server.
- Persetujuan pelanggan (consent) disimpan bersama order/request; patuhi batas frekuensi dan opt-out.
- Log pengiriman tidak boleh memuat isi pesan/PII berlebih; retry dibatasi jumlah & jendela waktunya, kegagalan akhir tercatat tanpa mengubah status bisnis.
- AI tidak boleh menentukan atau mengubah status pembayaran/order — pemicu notifikasi hanya transisi status sah oleh sistem/admin.

## 5. Usulan model data (future, bukan migration aktif)

Tabel baru di luar §2 `DATABASE_SPECIFICATION.md` saat ini:
- `orders` — `id`, `order_code` (unik), `source` (`catalog` | `request`), `request_id` (nullable bila dari Request), `product_id`, `plan_id`, data pelanggan (`customer_name`, `email`, `phone`), **snapshot** (§5A): `product_name_snapshot`, `plan_name_snapshot`, `unit_price_snapshot`, `total_amount`, `currency_code` (IDR), `intake_data jsonb` (jawaban form, dibekukan saat order dibuat), estimasi yang disetujui pelanggan (§5C): `estimated_duration_days_snapshot`, `estimated_completion_at`, `estimated_ship_at` (khusus fisik), `estimated_arrival_at` (hanya bila didukung data ekspedisi), `order_status`, `payment_status`, `work_status`, `delivery_status`, `paid_at` (diisi hanya saat admin verifikasi), `delivered_at`, `access_token_hash`, `created_at`, `updated_at`.
- `product_plans` (tambahan konseptual, §7 existing) — setiap paket wajib `estimated_duration_days` (D-23); ditampilkan sebagai perkiraan selesai sebelum pembayaran.
- `payments` (manual, dibayar penuh) — `order_id`, `method` (`bank_transfer`), `amount_expected`, `amount_received` (nullable), `customer_claim` (referensi/kode yang dikonfirmasi pelanggan via WA, bukan bukti), `proof_file_id` (**wajib** sebelum verifikasi — bukti transfer tersimpan privat), `payment_status` per order (§5A), `verified_by`, `verified_at`, `rejection_reason` (nullable, wajib terisi bila ditolak — §5B), `note`, `created_at`, `updated_at`. Status pembayaran tidak pernah diubah oleh pelanggan/AI.
- `service_requests` — `id`, `reference_code` (unik, terpisah dari `order_code`), `category_slug`, `contact_name`, `email`, `phone`, `summary`, `category_answers jsonb`, `consent_to_contact`, `request_status` (§5A), `assigned_to`, timestamps.
- `quotations` — `id`, `request_id`, `scope_text`, `price_amount`, `currency_code`, `estimated_days`, `terms_text`, `valid_until`, `quotation_status` (`draft|sent|approved|rejected|expired`), `approved_at`, timestamps. Hanya `approved` yang membuka pembuatan order.
- `order_events` — append-only audit: `order_id`, `actor_id` (nullable = sistem), `dimension` (`order|payment|work|delivery`), `old_status`, `new_status`, `note`, `created_at`.
- `request_events` — append-only audit request/penawaran: `request_id`, `quotation_id` (nullable), `actor_id`, `event_type`, `old_status`, `new_status`, `note`, `created_at`.
- `order_files` — `order_id`, `kind` (photo/reference/proof/result), `storage_path`, `mime_type`, `size_bytes`, `created_at` (bucket private; akses hanya via signed URL berumur terbatas).
- `shipments` — `order_id`, `carrier`, `tracking_number`, `shipped_at`, `delivered_at`, `note` (khusus fulfillment fisik; diisi admin).
- `order_notifications` — `order_id`/`request_id`, `channel` (wa/email), `template`, `status`, `attempts`, `next_retry_at`, `sent_at`, `error_code` (log pengiriman + retry, D-30).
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

### 5B. Bukti transfer, review admin, dan penolakan (D-27)

- Pelanggan wajib mengunggah bukti transfer; order berstatus bayar `claimed` hanya setelah bukti diterima. Tanpa bukti, admin tidak dapat memverifikasi dan pekerjaan tidak dimulai.
- Admin me-review bukti terhadap nominal tagihan dan rekening tujuan, lalu menetapkan `verified` (dengan `verified_by` + `verified_at` teraudit) atau menolak dengan `rejection_reason` terstruktur. Alasan penolakan yang diakui sistem: nominal tidak sesuai tagihan; bukti tidak terbaca/tidak lengkap; indikasi bukti tidak sah; transfer ke rekening/nominal tujuan yang salah; bukti bukan milik order ini.
- Penolakan memberi tahu pelanggan (WA + email, §4) berisi alasan dan langkah perbaikan (unggah ulang bukti yang jelas / transfer ulang yang benar). Status bayar kembali ke `unpaid`/`claimed` sesuai perbaikan — **tidak ada jalur** yang melunaskan selain verifikasi admin atas bukti yang sah. Riwayat klaim, bukti, dan penolakan tetap pada audit pembayaran/order.

### 5C. Estimasi, tanggal, dan perubahan jadwal (D-23)

- Setiap paket memiliki `estimated_duration_days`; sebelum pembayaran pelanggan melihat perkiraan tanggal selesai yang dihitung server dari estimasi paket (dan, untuk cetak, komponen ekspedisi bila didukung data).
- Undangan cetak membedakan tiga hal yang tidak boleh dilebur: (1) estimasi tanggal selesai produksi, (2) perkiraan tanggal dikirim (setelah produksi/QC), (3) perkiraan tiba — yang ketiga **hanya** ditampilkan bila didukung data ekspedisi (layanan/agen/estimasi hari); bila tidak didukung, tampilkan "tanggal tiba menyusul setelah resi terbit", jangan menjanjikan tanggal tiba rekaans.
- Estimasi yang disetujui pelanggan dibekukan pada snapshot order. Jika jadwal berubah, admin memperbarui tanggal dengan alasan yang tercatat di audit dan pelanggan menerima pemberitahuan (§4) — tanggal lama tetap terbaca pada riwayat.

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
- **OF-17** Pembayaran hanya dapat terverifikasi bila bukti transfer wajib ada dan lolos review admin; penolakan transfer bermasalah selalu disertai alasan terstruktur dan pemberitahuan perbaikan ke pelanggan; tidak ada status lunas dari klaim/WA/AI.
- **OF-18** Setiap paket menampilkan estimasi selesai sebelum pembayaran; estimasi yang disetujui tersimpan pada order; perubahan jadwal admin tercatat beralasan dan memberitahu pelanggan; tanggal tiba cetak hanya tampil bila didukung data ekspedisi.
- **OF-19** Setiap perubahan status penting memicu notifikasi WA dari event backend dengan log pengiriman + retry; email dikirim untuk bukti order dan penyerahan file digital; tanpa provider terkonfigurasi tidak ada klaim/kirim palsu.
- **OF-20** File pelanggan dan hasil digital tersimpan privat; hasil hanya dapat diunduh lewat tautan terbatas berumur (setelah pembayaran terverifikasi untuk produk berbayar).

## 8. Keputusan yang dibutuhkan

| ID | Topik | Usulan | Status |
|---|---|---|---|
| D-20 | Penyedia notifikasi WhatsApp | Meta WhatsApp Cloud API atau gateway lokal; kredensial hanya di server | OPEN |
| D-21 | Mekanisme kirim produk digital | Supabase Storage private + signed URL (utama); Drive link hanya fallback | OPEN |
| D-22 | Aktivasi checkout/pembayaran | Order katalog + Request + pembayaran manual masuk scope MVP; gateway berikutnya | **LOCKED** (2026-12-11) |
| D-23 | Estimasi paket & tanggal | Estimasi wajib per paket; tiga tanggal cetak terpisah; perubahan beralasan + notifikasi | **LOCKED (prinsip)** (2026-12-11); angka per paket = data katalog |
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

Terjawab oleh keputusan terkunci 2026-12-11: backend = Supabase tunggal (D-29); checkout katalog dan Request Layanan berdampingan (D-25/D-26); pembayaran MVP = transfer manual penuh + bukti wajib + verifikasi admin (D-27); pengesahan supersede D-17/D-05 selesai (D-22).

Masih terbuka (data operasional/provider, bukan lagi keputusan arsitektur):

1. Notifikasi WA/email: provider mana dan kredensial apa? (D-20 — belum tersedia; desain event-driven + log + retry sudah terkunci pada D-30)
2. Angka durasi estimasi per paket (terutama undangan cetak + ekspedisi): diisi sebagai data katalog oleh pemilik/admin; sumber data untuk perkiraan tiba (§5C) ditentukan pada Tahap 5.
3. Data operasional transfer manual: rekening tujuan yang ditampilkan, format instruksi, dan batas keterbacaan bukti yang diterima admin. (D-27)
4. Masa berlaku tautan unduhan privat (default signed URL) dan batas kirim ulang. (D-21 detail Tahap 5)
5. Akun pelanggan penuh tetap pasca-MVP; akses tamu via kode order + token (D-24) belum diputus.
