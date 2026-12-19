# Deployment Runbook — Express + MySQL + Cloudflare

**Status:** Siap dijalankan untuk staging setelah host Express + MySQL dan akun Cloudflare pemilik tersedia (D-29: backend produksi = MySQL only). Langkah deployment frontend sudah terotomatisasi sebagian lewat GitHub Actions (`.github/workflows/ci.yml` untuk pemeriksaan, `deploy-staging.yml` manual untuk staging); konfigurasi host Express + MySQL, migration database, dan aplikasi server mengikuti dokumentasi pemilik host.

## 1. Prasyarat
- Repository GitHub.
- Build production berhasil secara lokal.
- Host Express + MySQL siap diakses publik (alamat API untuk `VITE_API_BASE_URL`).
- Database MySQL terpasang.
- Environment variables backend dan R2 disiapkan melalui secret manager hosting (tidak di-commit).
- Tidak ada secret di repository.
- Akun Cloudflare untuk deploy Worker + aset statis.

## 2. Variabel Lingkungan
Frontend hanya memerlukan satu variabel publik (build-time):
- `VITE_API_BASE_URL` — alamat backend Express + MySQL yang dapat dijangkau (mis. `https://api.staging.example.com`). Ditanam ke bundle saat build; mengubahnya mengharuskan build ulang dan deploy ulang.

Backend Express membutuhkan (via secret manager hosting, nilai tidak dicantumkan di sini):
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — koneksi pool MySQL.
- `JWT_SECRET` — wajib minimal 32 byte untuk token sesi admin; tidak ada nilai default.
- `CORS_ORIGIN` — origin frontend yang diizinkan; isi dengan domain staging/produksi.
- `STORAGE_PROVIDER=r2` — wajib di produksi; disk lokal hanya untuk development.
- `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT_URL`, `R2_BUCKET_NAME` — penyimpanan bukti pembayaran (R2/S3-kompatibel).

## 3. Jalur Database (baru vs lama)
Pemilik harus menentukan **salah satu** jalur di bawah sebelum deploy pertama. Jangan menjalankan keduanya secara bersamaan, dan jangan melewatkan migration yang diperlukan.

### Jalur A — Database baru (belum ada tabel DigitalBox)
Jalankan `server/src/schema.sql` terlebih dahulu. Skema ini **sudah mencakup** tabel `payment_proofs` dan kolom offer (isi migration 0009). Lalu jalankan `0010` untuk menambahkan tabel `order_details`. Skema baru sudah menggunakan `access_token_hash` dan tidak berisi akun admin atau rekening demo, jadi **jangan** jalankan `0011`.

Urutan: `schema.sql` → `0010_customer_answers.sql`

**Jangan** jalankan `0009_payment_proofs_and_offers.sql` pada database baru — kolom dan tabelnya sudah ada dalam `schema.sql`, sehingga akan gagal atau membuat duplikasi.

### Jalur B — Database lama (sudah ada tabel dari schema.sql versi sebelumnya)
Untuk database lama yang belum menjalankan 0009: jalankan `0009` (menambahkan `payment_proofs` + kolom offer), lalu `0010` (menambahkan `order_details`), lalu `0011` (hash token lama dan menonaktifkan data demo). `0011` hanya dijalankan sekali pada database lama yang masih memiliki kolom `access_token` mentah.

Urutan: `0009_payment_proofs_and_offers.sql` → `0010_customer_answers.sql` → `0011_security_hardening.sql`

**Jangan** melewatkan `0010` — tabel `order_details` diperlukan untuk intake snapshot dan estimasi order, dan tidak ada di `schema.sql` maupun `0009`.

Jika database lama sudah memiliki sebagian tabel/kolom tersebut, cek schema aktual sebelum migrasi dan jangan ulangi migration yang sudah diterapkan. Jalankan `0011` sekali jika dan hanya jika kolom masih bernama `access_token`; jangan jalankan pada database baru yang sudah memakai `access_token_hash`.

### Bootstrap admin dan instruksi transfer
Atur `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimal 12 karakter), `ADMIN_DISPLAY_NAME`, serta konfigurasi DB/JWT di secret manager. Jalankan `npm --prefix server run admin:create` sekali, lalu hapus `ADMIN_PASSWORD` dari environment. Setelah login, isi detail rekening dan instruksi pembayaran sebenarnya melalui halaman pengaturan admin. Database baru tidak memiliki rekening contoh; pelanggan baru dapat membayar setelah admin mengaktifkan metode valid.

## 4. Build Frontend
Perintah standar Vite (verifikasi `package.json`):
```bash
npm ci
npm run build
```
Output aktual Vite: `dist/client/` (aset statis + `index.html`) dan `dist/digital_toolbox/` (bundle Worker dari `worker/index.ts` + `wrangler.json`). Semua panggilan API frontend mengarah ke `VITE_API_BASE_URL`; worker mengembalikan `503 BACKEND_NOT_CONFIGURED` untuk semua rute `/api/v1/*` (backend adalah Express + MySQL eksternal, bukan Worker/D1).

## 5. Deploy Frontend
Deploy dilakukan sebagai **Cloudflare Worker + aset statis** sesuai `wrangler.jsonc` (`assets.not_found_handling = "single-page-application"` mengurus SPA fallback/deep link):

- Otomatis (staging): GitHub Actions → tab **Actions** → jalankan workflow `Deploy Staging (Cloudflare)` secara manual. Workflow ini membangun dengan secret `VITE_API_BASE_URL` lalu menjalankan `npx wrangler deploy` memakai secret `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID`. Sebelum build, workflow memvalidasi `VITE_API_BASE_URL` tidak kosong, menggunakan skema `https://`, dan bukan localhost. Nilai secret hanya milik pemilik repo.
- Manual lokal (pemilik, setelah `npx wrangler login`): `npm run build` lalu `npx wrangler deploy`.
- Gunakan subdomain/URL platform untuk tahap awal; custom domain dapat ditambahkan kemudian di Dashboard Cloudflare.
- **Target URL hosting:** Worker bernama `digital-toolbox` (`wrangler.jsonc`) dengan `workers_dev: true` → `https://digital-toolbox.<subdomain-akun>.workers.dev`. Belum ada URL aktif sampai deploy pertama berhasil dijalankan pemilik terautentikasi.
- **Sebelum deploy pertama (pemilik):** (1) `npx wrangler login` di terminal lokal, atau isi secret GitHub `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`; (2) isi secret GitHub `VITE_API_BASE_URL` dengan alamat backend Express + MySQL staging; (3) pastikan database sudah siap melalui Jalur A atau Jalur B di atas; (4) jalankan `npm run deploy` (= build + `wrangler deploy`) atau workflow staging manual; (5) verifikasi §6.
- JANGAN mengklaim app sudah online sebelum output deploy menampilkan URL dan §6 terverifikasi di browser.

## 6. Verifikasi setelah Deploy
- Beranda dan route katalog terbuka.
- Refresh halaman detail tidak menghasilkan 404.
- Produk publik tampil sesuai status.
- Halaman detail produk menampilkan kategori, nama, label alur, deskripsi, harga atau "Konsultasi harga", tombol aksi, dan tag produk.
- Carousel pratinjau tampil bila produk memiliki `previewImages`; teks "Pratinjau belum tersedia" bila tidak ada.
- Form admin produk menyimpan dan menampilkan `gallery` serta `previewImages`.
- **Smoke check API + MySQL:** panggil endpoint health/order di backend Express melalui `VITE_API_BASE_URL`; respons harus berupa JSON (bukan HTML error 503/404) dan koneksi ke MySQL aktif (query sederhana seperti daftar kategori berhasil). Endpoint health yang hanya mengembalikan status statis **tidak dianggap** sebagai bukti database siap — harus ada bukti query ke MySQL berhasil.
- `GET {VITE_API_BASE_URL}/api/v1/ready` menjalankan `SELECT 1` ke MySQL. Wajib HTTP 200 dan `dependencies.mysql: "ok"`; `/health` saja hanya membuktikan proses Express hidup.
- Order pembuatan (total 0 untuk konsultasi, `offer_status` pending), upload bukti pembayaran, dan verifikasi bukti oleh admin berfungsi.
- Admin login dan dapat mengelola data.
- User tanpa izin ditolak.
- Tidak ada secret di bundle frontend atau log.

## 7. Rollback
- Frontend/Worker: jalankan ulang workflow staging dari commit sebelumnya, atau `npx wrangler rollback` untuk kembali ke versi Worker terakhir (pemilik, terautentikasi).
- Export cadangan data: halaman admin menyediakan ekspor data sesuai kebutuhan (CSV) untuk arsip/offline.
- Untuk perubahan database, gunakan migration forward-fix atau prosedur restore yang telah diuji; jangan menghapus data produksi secara manual.
- Catat insiden, waktu, perubahan, dampak, dan tindakan pemulihan.

## 8. Smoke Test Login / API / Order
1. **Kesiapan API:** panggil `GET {VITE_API_BASE_URL}/api/v1/ready`; pastikan HTTP 200 dan `dependencies.mysql: "ok"`.
2. **Login admin:** buka halaman login admin, masukkan kredensial admin, verifikasi redirect ke dashboard admin dan token sesi tersimpan.
3. **API order:** buat order produk konsultasi via frontend, verifikasi respons berisi kode order dan `offer_status: pending`.
4. **Bukti pembayaran:** setelah admin membuat penawaran dan pelanggan menyetujuinya, unggah bukti transfer; verifikasi file tersimpan di R2 dan status berubah setelah admin verifikasi/terima.
5. **API order detail:** panggil `GET {VITE_API_BASE_URL}/api/v1/admin/orders/:id` dengan token admin, verifikasi detail order dan bukti pembayaran ditampilkan.
6. **Frontend/API:** pastikan halaman publik tidak menerima error 503 dan semua request menggunakan host Express + MySQL yang benar.

## 9. Keterbatasan Free Tier
Free tier Cloudflare dapat memiliki kuota, batas build, jeda proyek tidak aktif, batas storage/egress, dan tanpa SLA/backup tertentu. Verifikasi ketentuan terbaru sebelum launch. Siapkan export/backup mandiri dan rencana upgrade bila penggunaan meningkat. Host Express + MySQL sendiri bertanggung jawab atas ketersediaan dan cadangan database.
