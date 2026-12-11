# ACCEPTANCE_CRITERIA — Digital Toolbox MVP (Phase 3)

**Status:** Final untuk fondasi inquiry-first yang sudah dibangun. Keputusan scope kini D-22 s.d. D-30 (D-05/D-17 SUPERSEDED): kriteria transaksional (order katalog, Request Layanan, pembayaran manual) berada di `ORDER_FLOWS_BY_CATEGORY.md` (OF-01..OF-20) sebagai scope yang disetujui namun **belum diimplementasikan**; dokumen ini tetap menjadi acuan kriteria fondasi katalog/inquiry/admin. Setiap fitur memiliki satu bagian dengan tujuan, kondisi awal, input, proses, output, kondisi gagal, kriteria kelulusan, dan test case. Test case memetakan skenario wajib `TEST_STRATEGY.md` §2. Fitur dinyatakan selesai hanya bila seluruh kriteria kelulusannya PASS pada environment nyata (bukan demo) dan quality gate Phase 5 terpenuhi.

## F-01 Katalog publik

- **Tujuan:** Pengunjung menemukan produk published berdasarkan kategori/sektor dan pencarian (BR-01, FR-01, FR-02).
- **Kondisi awal:** Terdapat produk `published` dan `draft`/`archived` di database; pengunjung belum login.
- **Input:** Kategori terpilih (atau "Semua"), kata kunci pencarian, filter sektor opsional.
- **Proses:** Frontend mengambil hanya kategori aktif dan produk `published`; pencarian/filter diterapkan pada himpunan tersebut.
- **Output yang diharapkan:** Kartu produk hanya berisi produk published; jumlah hasil sesuai; produk draft/archived tidak muncul dalam bentuk apa pun (termasuk hasil pencarian dan direct URL).
- **Kondisi gagal:** Produk draft bocor ke publik; halaman kosong tanpa pesan; overflow horizontal di mobile.
- **Kriteria kelulusan:** 100% produk tampil berstatus `published`; filter kategori/sektor dan pencarian benar pada desktop dan 390px; keadaan kosong menampilkan pesan bahasa Indonesia yang membantu.
- **Test case:** TC-01 skenario TEST_STRATEGY #1 (hanya published), TC-02 pencarian kata kunci, TC-03 kategori kosong menampilkan empty state, TC-04 responsif 390px tanpa overflow.

## F-02 Detail produk

- **Tujuan:** Pengunjung membaca manfaat, fitur, paket/harga, dan mengirim inquiry untuk produk tertentu (BR-02, FR-03).
- **Kondisi awal:** Produk `published` dengan ≥0 paket aktif; paket `custom_quote` ada sebagai contoh.
- **Input:** Slug produk pada URL; pilihan paket pada form inquiry.
- **Proses:** Halaman memuat produk by slug + paket aktif; `custom_quote` ditampilkan sebagai "Konsultasi harga" (bukan Rp0).
- **Output yang diharapkan:** Breadcrumb benar; harga/paket sesuai database; CTA inquiry membuka form dengan produk/paket terpilih; slug produk draft/archived menghasilkan halaman tidak ditemukan.
- **Kondisi gagal:** Harga nol untuk custom quote; paket produk lain dapat dipilih; URL slug lama (id demo) tidak tertangani dengan redirect/404 yang disengaja.
- **Kriteria kelulusan:** Seluruh field detail berasal dari database; tidak ada harga/klaim yang tidak ada di data; form terpraseleksi dengan benar.
- **Test case:** TC-05 detail by slug, TC-06 custom_quote, TC-07 slug tidak ditemukan, TC-08 paket tidak cocok dengan produk ditolak server saat submit.

## F-03 Inquiry publik (Edge Function)

- **Tujuan:** Pengunjung mengirim permintaan demo/konsultasi/pemesanan dan menerima nomor referensi (BR-03, FR-04, FR-05).
- **Kondisi awal:** Edge Function `create-inquiry` aktif; produk/paket target published (bila dipilih).
- **Input:** `contact_name`, `business_name?`, `email`, `phone?`, `message`, `product_id?`, `plan_id?` (+ honeypot & idempotency key internal).
- **Proses:** Validasi server (wajib, format, panjang, kepemilikan paket); rate limit per IP+email; deduplikasi submit ganda; simpan `inquiries` (status `new`) + event awal dalam satu transaksi; hasilkan `reference_code`.
- **Output yang diharapkan:** `201 {reference_code, status:"new"}`; baris inquiry dan event awal tersimpan; UI menampilkan reference code berbahasa Indonesia.
- **Kondisi gagal:** Input invalid tersimpan; inquiry ganda dari dobel klik; spam menembus honeypot/rate limit; klien dapat mengatur `status`/`reference_code`.
- **Kriteria kelulusan:** Skenario sukses + seluruh kondisi gagal di atas lolos; tidak ada jalur tulis publik lain ke `inquiries`.
- **Test case:** TC-09 submit sukses + reference code, TC-10 validasi per field (pesan Indonesia), TC-11 dobel submit = satu inquiry, TC-12 rate limit 429, TC-13 honeypot terisi tidak menyimpan data, TC-14 payload berisi `status` dari klien diabaikan.

## F-04 Autentikasi & proteksi admin

- **Tujuan:** Hanya pengguna login ber-role berhak yang dapat mengakses area admin dan data admin (FR-09).
- **Kondisi awal:** User admin dibuat di Supabase Auth; RLS aktif; pendaftaran publik nonaktif.
- **Input:** Email/kata sandi pada `/admin/login`; percobaan akses langsung URL admin tanpa login; percobaan query PostgREST sebagai anon/non-admin.
- **Proses:** Supabase Auth memverifikasi; RLS + `profiles.role` memutuskan akses data.
- **Output yang diharapkan:** Admin masuk ke dashboard; anon/non-admin ditolak (redirect login untuk UI, 401/403 untuk API); pengguna tidak dapat mengubah `role`-nya sendiri.
- **Kondisi gagal:** Halaman demo MSW masih dapat diakses; akses admin lolos hanya dengan menyembunyikan menu; token/secret di bundle.
- **Kriteria kelulusan:** Seluruh sel "Tidak" pada `SECURITY_MATRIX.md` terbukti negatif; tidak ada kredensial demo pada bundle produksi.
- **Test case:** TC-15 login admin sukses/gagal, TC-16 akses URL admin tanpa login, TC-17 query langsung sebagai anon ditolak, TC-18 eskalasi role sendiri ditolak, TC-19 bundle produksi bebas kredensial demo/secret.

## F-05 Admin CRUD produk & paket

- **Tujuan:** Admin mengelola produk dan paket termasuk arsip (FR-06).
- **Kondisi awal:** Admin login; terdapat kategori aktif.
- **Input:** Form produk (nama, slug, kategori, deskripsi, tipe, sektor, status, featured) dan paket (nama, billing_type, harga).
- **Proses:** Validasi client+server; slug unik; perubahan `published_at` saat pertama publish; nonaktif dinonaktifkan dengan konfirmasi.
- **Output yang diharapkan:** Produk/paket tersimpan; publik hanya melihat published; arsip mempertahankan data dan inquiry historis.
- **Kondisi gagal:** Slug duplikat tersimpan; paket custom_quote terisi harga (atau sebaliknya); hard delete dari UI.
- **Kriteria kelulusan:** CRUD + arsip berfungsi; konsistensi publik sesuai F-01/F-02 setelah perubahan.
- **Test case:** TC-20 buat produk draft→publish, TC-21 slug duplikat ditolak, TC-22 validasi harga custom_quote, TC-23 arsip dengan inquiry historis tetap utuh.

## F-06 Admin CRUD kategori

- **Tujuan:** Admin mengelola kategori dan urutan tampil katalog (FR-07).
- **Kondisi awal:** Admin login.
- **Input:** Nama, slug, deskripsi, aktif/nonaktif, urutan.
- **Proses:** Validasi + slug unik; kategori berisi produk tidak dapat dihapus (RESTRICT) — nonaktifkan sebagai alternatif.
- **Output yang diharapkan:** Katalog publik mengikuti perubahan; urutan tampil sesuai `sort_order`.
- **Kriteria kelulusan:** CRUD kategori berfungsi; penghapusan berkategori berisi ditolak dengan pesan yang dapat ditindaklanjuti.
- **Test case:** TC-24 CRUD kategori, TC-25 hapus kategori berisi ditolak, TC-26 urutan tampil publik benar.

## F-07 Admin workflow inquiry

- **Tujuan:** Admin (dan operator bila D-08 disetujui) menindaklanjuti inquiry dengan status, penugasan, catatan, dan riwayat (BR-05, FR-08, FR-10).
- **Kondisi awal:** Terdapat inquiry `new` dari F-03.
- **Input:** Filter status/pencarian; perubahan status; penugasan; catatan internal.
- **Proses:** Perubahan status/penugasan memicu trigger `inquiry_events` (actor = pengguna login); daftar memperbarui sesuai filter.
- **Output yang diharapkan:** Status dan riwayat event konsisten; dashboard menghitung pipeline dari data yang sama; PII tidak terekspos ke publik.
- **Kondisi gagal:** Perubahan status tanpa event; inquiry hilang setelah refresh; anonim dapat membaca detail inquiry (termasuk menebak reference code).
- **Kriteria kelulusan:** Alur `new→contacted→qualified→proposal_sent→won/lost` tercatat lengkap dengan pelaku dan waktu; data persisten lintas perangkat.
- **Test case:** TC-27 alur status + event, TC-28 penugasan tercatat, TC-29 pencarian/filter admin, TC-30 anon membaca inquiry ditolak, TC-31 data tetap setelah refresh/perangkat lain.

## F-08 Dashboard admin

- **Tujuan:** Admin melihat ringkasan operasional (inquiry baru per status, jumlah produk per status).
- **Kondisi awal:** Admin login; data inquiry/produk bervariasi.
- **Input:** Tidak ada (tampilan ringkasan) + tautan ke daftar terkait.
- **Output yang diharapkan:** Angka cocok dengan query sumbernya; tidak menampilkan PII (nama/email peminta) pada kartu ringkasan.
- **Kriteria kelulusan:** Angka dashboard = angka daftar pada saat yang sama (tanpa cache basi yang menyesatkan); loading/error state tersedia.
- **Test case:** TC-32 akurasi hitungan dashboard, TC-33 loading/error state.

## Kriteria lintas fitur (berlaku untuk F-01 s.d. F-08)

- Pesan error memakai bahasa Indonesia yang menjelaskan masalah dan cara mengatasinya; tidak ada stack trace/secret pada UI, log klien, atau respons API.
- Layout responsif tanpa horizontal overflow pada 390px, 768px, dan desktop; fokus keyboard terlihat; target sentuh ≥44px.
- Tidak ada tombol/tautan placeholder yang tampak aktif; tidak ada data demo yang tampil sebagai data produksi.
- Build produksi lulus, lint lulus, test relevan lulus, dan tidak ada error console kritis.
