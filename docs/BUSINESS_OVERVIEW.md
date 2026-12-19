# Business Overview — Digital Toolbox

**Versi:** 1.0  
**Tanggal:** 2026-12-11  
**Status:** Dokumen ringkasan bisnis; bukan bukti bahwa seluruh fitur sudah dibangun atau layanan sudah beroperasi.

## 1. Ringkasan bisnis

Digital Toolbox dirancang sebagai etalase dan layanan digital untuk membantu individu, kreator, organisasi, dan usaha kecil/menengah memperoleh produk siap pakai maupun bantuan digital yang dipesan sesuai kebutuhan. Pelanggan dapat memilih produk dan paket dari katalog, mengisi data yang relevan, lalu mengikuti alur pengerjaan produk tersebut. Jika kebutuhan belum tersedia di katalog, pelanggan dapat mengirim **Request Layanan** untuk ditinjau dan diberi penawaran.

Platform menggabungkan beberapa model pemenuhan: unduhan file, pembuatan aset/desain, pembuatan website atau aplikasi ringan, otomatisasi, serta analisis dan konsultasi. Karena jenis hasil, informasi yang dibutuhkan, dan durasi pengerjaan berbeda, **alur pemesanan ditentukan oleh setiap produk/paket**, bukan hanya oleh kategori.

> **Status saat ini:** katalog dan panel admin masih berupa prototipe/demo lokal. Backend Supabase, database produksi, order, pembayaran, unggah bukti, fulfillment, dan notifikasi belum aktif. Rincian bukti implementasi ada di `FEATURE_MATRIX.md` dan `AUDIT_REPORT.md`.

## 2. Masalah pelanggan dan nilai yang ditawarkan

### Kebutuhan yang ingin dilayani

- Pelanggan memerlukan aset digital sederhana tanpa harus mencari penyedia berbeda untuk tiap kebutuhan.
- Pelanggan ingin melihat ruang lingkup, harga, data yang harus disiapkan, dan perkiraan waktu sebelum memesan.
- Kebutuhan khusus kadang belum cocok dengan paket yang tampil di etalase.
- Pelanggan perlu mengetahui status pembayaran dan pengerjaan agar tidak merasa pesanannya tidak diproses.

Masalah di atas merupakan **hipotesis bisnis yang perlu divalidasi melalui pelanggan nyata**; dokumen ini tidak menyatakan ukuran pasar atau tingkat permintaan yang sudah terbukti.

### Nilai yang ditawarkan

- Katalog ringkas untuk produk siap pakai dan layanan digital.
- Form pemesanan yang sederhana dan sesuai kebutuhan produk.
- Harga, cakupan, ketentuan, dan estimasi disampaikan sebelum pelanggan membayar.
- Jalur Request Layanan untuk kebutuhan di luar paket yang tersedia.
- Pembayaran MVP melalui transfer penuh dengan verifikasi manual.
- Status order, pembayaran, pengerjaan, dan pengiriman dicatat secara terpisah.

## 3. Pelanggan yang dituju

- **Individu dan keluarga:** ebook, undangan digital/cetak, dokumen dan kebutuhan presentasi.
- **Kreator dan pekerja mandiri:** konten media sosial, desain, template, dan alat bantu AI.
- **UMKM dan usaha lokal:** website sederhana, aplikasi ringan, identitas visual, otomasi, analisis, dan pengaturan profil bisnis.
- **Organisasi kecil:** presentasi, dokumen administrasi dasar, materi promosi, serta layanan digital sesuai brief.

Segmen tersebut adalah target awal yang perlu diuji. Prioritas segmen peluncuran dan strategi akuisisi belum dikunci.

## 4. Katalog dan portofolio layanan

Navigasi katalog menggunakan kategori berikut. Kategori memudahkan penelusuran; setiap produk tetap memiliki tipe, paket, form, alur pemenuhan, durasi, dan aturan revisinya sendiri.

1. Ebook
2. Undangan & Desain
3. Website
4. Aplikasi
5. Presentasi & Slide
6. Prompt & AI Tools
7. Konten & Medsos
8. Dokumen & Legalitas Dasar
9. Identitas & Mockup
10. AI Automation
11. Analisis & Strategi
12. Google Bisnis & Maps

Katalog dapat dikembangkan dengan kategori atau produk baru tanpa menjadikan semua kategori mempunyai proses order yang sama. Produk yang belum siap dijual sebaiknya tidak ditampilkan sebagai produk aktif.

## 5. Model pendapatan

Model pendapatan yang direncanakan:

- Penjualan satu kali untuk file/produk digital siap pakai.
- Harga paket untuk layanan dengan ruang lingkup dan hasil yang sudah ditentukan.
- Penawaran khusus untuk Request Layanan yang memerlukan brief atau ruang lingkup berbeda.

Pembayaran MVP direncanakan melalui transfer bank manual **penuh**, dengan bukti transfer wajib dan verifikasi admin sebelum produk berbayar dikirim atau pekerjaan dimulai. Payment gateway merupakan pengembangan berikutnya, bukan bagian MVP aktif.

Harga, rekening, pajak, kebijakan pengembalian dana, biaya cetak/pengiriman, serta margin per layanan belum ditetapkan dalam dokumen ini dan harus diputuskan sebelum transaksi nyata dibuka.

## 6. Perjalanan pelanggan dan alur transaksi

### A. Produk atau paket yang tersedia di katalog

1. Pelanggan memilih produk/paket dan membaca cakupan, harga, estimasi, serta ketentuan.
2. Pelanggan mengisi form yang sesuai dengan produk dan menyetujui ringkasan order.
3. Sistem membuat order dan snapshot produk, paket, harga, data form, serta estimasi yang disetujui.
4. Pelanggan membayar penuh melalui transfer dan mengirim bukti pembayaran.
5. Admin memeriksa bukti. Hanya admin yang dapat menetapkan pembayaran terverifikasi.
6. Setelah pembayaran terverifikasi, produk dipenuhi berdasarkan data pesanan. Admin tidak meminta konfirmasi ulang atas brief yang sudah disetujui; pelanggan dihubungi hanya jika data wajib tidak lengkap/tidak valid atau untuk persetujuan pratinjau yang memang dicantumkan pada produk.
7. Pelanggan menerima pembaruan status dan hasil sesuai jenis produk.

### B. Request Layanan untuk kebutuhan di luar katalog

1. Pelanggan memilih kategori dan mengirim ringkasan kebutuhan melalui form Request Layanan.
2. Request mendapat nomor referensi, tetapi **belum menjadi order dan belum menimbulkan tagihan**.
3. Admin meninjau kebutuhan dan mengirim ruang lingkup, harga, estimasi, dan ketentuan.
4. Jika pelanggan menyetujui penawaran, sistem membuat order dari penawaran tersebut.
5. Pelanggan membayar penuh dan mengirim bukti transfer; admin memverifikasi sebelum pekerjaan dimulai.

### Bentuk pemenuhan utama

- **File siap pakai:** akses unduh diberikan setelah pembayaran diverifikasi.
- **Desain kustom/undangan:** brief → desain → revisi sesuai paket → persetujuan pratinjau bila berlaku → serah hasil digital atau produksi/cetak dan pengiriman bila paket menyatakannya.
- **Website/aplikasi/otomatisasi:** brief dan kebutuhan → pembayaran → pengerjaan sesuai ruang lingkup → uji/serah terima.
- **Analisis/konsultasi/Google Business Profile:** pengumpulan data yang aman → jadwal/sesi atau analisis → laporan/hasil.

Durasi dan tanggal penyelesaian harus ditetapkan per paket. Untuk barang cetak, estimasi produksi, tanggal kirim, dan perkiraan tiba merupakan informasi terpisah; tanggal tiba hanya diberikan jika sumber data pengiriman mendukungnya.

## 7. Operasi dan peran

- **Pelanggan:** memilih produk, memberikan data yang diperlukan, membayar, mengirim bukti, dan menerima hasil/status.
- **Admin:** mengelola katalog dan paket, meninjau Request Layanan, mengirim penawaran, memverifikasi pembayaran, memperbarui pengerjaan/pengiriman, dan menangani pelanggan.
- **Penyedia layanan/mitra:** dapat membantu produksi desain, cetak, pengiriman, hosting, email, atau WhatsApp jika dipilih dan dikontrak. Tidak ada mitra/provider yang dianggap aktif tanpa verifikasi.
- **Sistem:** menyimpan order dan snapshot, membatasi akses file, mencatat perubahan, serta memicu notifikasi dari perubahan status yang sah. AI boleh membantu komunikasi/operasi sesuai batas yang disetujui, tetapi tidak boleh memutuskan status pembayaran atau order.

## 8. Prinsip keamanan dan kepercayaan

- Kumpulkan hanya data pelanggan yang diperlukan untuk produk terkait.
- Jangan meminta kata sandi, API key, token, atau secret melalui form.
- Bukti transfer dan berkas pelanggan harus privat dan dapat diakses hanya oleh pihak berwenang.
- Harga dan status pembayaran harus divalidasi di backend; klik pelanggan atau pesan WhatsApp bukan bukti pembayaran lunas.
- Akses admin harus dilindungi autentikasi dan hak akses.
- Perubahan penting pada pembayaran, order, dan fulfillment harus tercatat.
- Tautan unduhan harus terbatas/bermasa berlaku ketika mekanisme storage sudah tersedia.
- Persetujuan pelanggan untuk komunikasi disimpan; provider email dan WhatsApp membutuhkan integrasi serta kredensial yang dikelola aman.

## 9. Ruang lingkup MVP dan status kesiapan

### Scope bisnis MVP yang disetujui

- Katalog dan detail produk.
- Order langsung untuk produk/paket yang tersedia.
- Request Layanan dengan penawaran sebelum order.
- Transfer manual penuh dengan bukti wajib dan verifikasi admin.
- Status order, pembayaran, pengerjaan, dan pengiriman yang terpisah.
- Estimasi waktu per paket dan pembaruan status penting kepada pelanggan.
- File privat dan akses unduhan terbatas sesuai kemampuan storage.

### Kondisi teknis yang diketahui dari dokumen proyek

- Frontend React/Vite/TypeScript dan data katalog/admin demo tersedia di repo.
- Storefront serta fungsi admin tertentu beroperasi dalam mode demo/mock; perubahan data demo dapat hilang setelah reload.
- Supabase adalah backend tunggal yang diputuskan untuk proyek ini, tetapi project nyata belum tersedia/terverifikasi menurut audit terakhir.
- Order, Request berpenawaran, pembayaran, bukti transfer, fulfillment, dan notifikasi belum diimplementasikan sebagai alur produksi.
- WhatsApp dan email otomatis memerlukan pemilihan provider dan kredensial.
- Mekanisme pelanggan melihat status/riwayat pesanan (D-24) masih perlu diputuskan. Pembaruan melalui WhatsApp tidak dengan sendirinya berarti halaman tracking sudah tersedia.

Untuk status rinci per fitur, gunakan `FEATURE_MATRIX.md`; urutan kerja dan gerbang implementasi ada di `ROADMAP.md`.

## 10. Risiko dan hal yang perlu diputuskan

| Topik | Kondisi | Tindakan sebelum peluncuran |
|---|---|---|
| Validasi permintaan | Target masalah belum divalidasi dengan data pelanggan | Uji wawancara/permintaan awal dan evaluasi kategori yang paling dibutuhkan |
| Katalog awal | Banyak jenis layanan, kapasitas pengerjaan belum dibuktikan | Pilih produk/paket yang siap dipenuhi; tetapkan pemilik dan kapasitas tiap layanan |
| Harga dan SLA | Harga serta durasi per paket belum lengkap | Tetapkan harga, batas ruang lingkup, revisi, dan estimasi realistis |
| Supabase | Project nyata dan verifikasi migration/RLS belum dilakukan | Siapkan project pemilik dan ikuti `SUPABASE_SETUP_AND_VERIFICATION.md` |
| Pembayaran manual | Rekening, prosedur rekonsiliasi, pengembalian dana belum ditetapkan | Tetapkan prosedur admin dan kebijakan pelanggan sebelum transaksi |
| Status pelanggan (D-24) | Cara akses histori/status order belum final | Putuskan tracking tamu berkode/token atau opsi lain yang aman |
| WhatsApp/email | Provider, biaya, kredensial, dan persetujuan belum siap | Pilih provider, uji template dan retry, serta dokumentasikan opt-out |
| File/pengiriman | Storage privat dan data ekspedisi perlu diverifikasi | Uji pembatasan akses, retensi file, proses pengiriman, dan pencatatan resi |
| Kepatuhan layanan | Dokumen dasar, data pribadi, dan batas layanan perlu diperjelas | Tinjau syarat, privasi, pengembalian dana, serta batas konsultasi/legalitas |

## 11. Indikator bisnis yang disarankan

Setelah sistem transaksi aktif, ukur indikator berikut. Target angka ditetapkan setelah ada baseline dan kapasitas operasional.

- Pengunjung katalog → klik produk → order terkirim.
- Rasio Request Layanan yang diberi penawaran dan disetujui.
- Rasio pembayaran terverifikasi terhadap order dibuat.
- Waktu dari order dibayar sampai pekerjaan dimulai dan selesai.
- Persentase order selesai sesuai estimasi.
- Tingkat revisi, pembatalan, pengembalian dana, dan komplain.
- Keberhasilan pengiriman file/notifikasi dan waktu respons admin.
- Pendapatan, biaya pemenuhan, serta margin per kategori/paket.

Jangan menampilkan angka pelanggan, produk terjual, rating, atau klaim dukungan sebelum metrik tersebut benar-benar tercatat dan dapat dibuktikan.

## 12. Tahap menuju peluncuran

1. Selesaikan keputusan bisnis operasional: katalog awal, harga, estimasi/SLA, rekening, refund, akses status pelanggan, dan provider komunikasi.
2. Siapkan project Supabase milik pemilik dan verifikasi migration, Auth, Storage privat, serta RLS di lingkungan pengembangan.
3. Implementasikan dan verifikasi alur transaksi bertahap: order katalog, Request/penawaran, pembayaran manual, fulfillment/admin, lalu notifikasi.
4. Uji alur lengkap pada data uji: bukti valid/ditolak, akses file, status, hak akses, keamanan, dan pemulihan kegagalan provider.
5. Jalankan staging dengan data non-produksi, lakukan smoke test dan persetujuan pemilik.
6. Peluncuran produksi hanya setelah semua gerbang pada `ROADMAP.md` lulus dan persetujuan deploy diberikan.

Dokumen implementasi detail: `ARCHITECTURE.md`, `ORDER_FLOWS_BY_CATEGORY.md`, `DATA_MODEL.md`, `API_CONTRACT.md`, `SECURITY_MATRIX.md`, `ROADMAP.md`, dan `DECISION_LOG.md`.
