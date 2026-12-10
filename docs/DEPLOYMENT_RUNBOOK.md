# Deployment Runbook — Static Hosting + Supabase

**Status:** Proposed; sesuaikan setelah akun dan repository aktual diverifikasi.

## 1. Prasyarat
- Repository GitHub.
- Build production berhasil secara lokal.
- Project Supabase dev/prod terpisah bila memungkinkan.
- Environment variables disiapkan pada hosting dan backend.
- RLS dan migration diuji.
- Tidak ada secret di repository.

## 2. Build frontend
Perintah standar Vite (verifikasi `package.json`):
```bash
npm ci
npm run build
```
Output umumnya `dist/`. Jangan mengasumsikan sebelum memeriksa konfigurasi proyek.

## 3. Deploy frontend
- Hubungkan repository ke Cloudflare Pages.
- Set build command dan output directory sesuai project.
- Masukkan hanya environment variable frontend yang memang aman untuk browser.
- Atur SPA fallback/redirect agar deep link dapat di-refresh.
- Gunakan subdomain platform untuk tahap awal; custom domain dapat ditambahkan kemudian.

## 4. Supabase
- Jalankan migration ke project target setelah backup/approval.
- Pastikan RLS aktif dan policy sesuai.
- Set Edge Function secrets melalui dashboard/CLI secret manager.
- Jangan menyalin service role key ke frontend.
- Jalankan smoke test setelah perubahan schema/function.

## 5. Verifikasi setelah deploy
- Beranda dan route katalog terbuka.
- Refresh halaman detail tidak menghasilkan 404.
- Produk publik tampil sesuai status.
- Inquiry tersimpan dan reference code tampil.
- Admin login dan dapat mengelola data.
- User tanpa izin ditolak.
- Tidak ada secret di bundle frontend atau log.

## 6. Rollback
- Rollback frontend ke deployment sebelumnya.
- Untuk perubahan database, gunakan migration forward-fix atau prosedur restore yang telah diuji; jangan menghapus data produksi secara manual.
- Catat insiden, waktu, perubahan, dampak, dan tindakan pemulihan.

## 7. Keterbatasan free tier
Free tier dapat memiliki kuota, batas build, jeda proyek tidak aktif, batas storage/egress, dan tanpa SLA/backup tertentu. Verifikasi ketentuan terbaru sebelum launch. Siapkan export/backup mandiri dan rencana upgrade bila penggunaan meningkat.
