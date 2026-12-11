# Deployment Runbook — Static Hosting + Supabase

**Status:** Siap dijalankan untuk staging setelah project Supabase dan akun Cloudflare pemilik tersedia (IMP-11). Langkah deployment frontend sudah terotomatisasi sebagian lewat GitHub Actions (`.github/workflows/ci.yml` untuk pemeriksaan, `deploy-staging.yml` manual untuk staging); penerapan migration, pembuatan admin pertama, dan deploy Edge Function mengikuti `docs/SUPABASE_SETUP_AND_VERIFICATION.md`.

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
Output aktual Vite: `dist/client/` (aset statis + `index.html`) dan `dist/digital_toolbox/` (bundle Worker dari `worker/index.ts` + `wrangler.json`). Variabel `VITE_*` tertanam ke bundle **saat build** — mengubah `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` mengharuskan build ulang dan deploy ulang. Tanpa keduanya, build produksi tetap dapat dibuat (mode demo nonaktif di produksi; etalase/katalog kosong sampai Supabase terhubung dan berisi produk `published`).

## 3. Deploy frontend
Deploy dilakukan sebagai **Cloudflare Worker + aset statis** sesuai `wrangler.jsonc` (`assets.not_found_handling = "single-page-application"` mengurus SPA fallback/deep link; `run_worker_first` untuk `/api/*`):

- Otomatis (staging): GitHub Actions → tab **Actions** → jalankan workflow `Deploy Staging (Cloudflare)` secara manual. Workflow ini membangun dengan secret `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` lalu menjalankan `npx wrangler deploy` memakai secret `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID`. Nilai secret hanya milik pemilik repo.
- Manual lokal (pemilik, setelah `npx wrangler login`): `npm run build` lalu `npx wrangler deploy`.
- Gunakan subdomain/URL platform untuk tahap awal; custom domain dapat ditambahkan kemudian di Dashboard Cloudflare.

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
- Frontend/Worker: jalankan ulang workflow staging dari commit sebelumnya, atau `npx wrangler rollback` untuk kembali ke versi Worker terakhir (pemilik, terautentikasi).
- Export cadangan data kontak: halaman admin **Permintaan → Unduh CSV (sesuai filter)** menghasilkan CSV permintaan (semua kolom tampil admin) untuk arsip/offline; ekspor tabel Supabase lewat Dashboard juga dapat dipakai sebagai cadangan berkala.
- Untuk perubahan database, gunakan migration forward-fix atau prosedur restore yang telah diuji; jangan menghapus data produksi secara manual.
- Catat insiden, waktu, perubahan, dampak, dan tindakan pemulihan.

## 7. Keterbatasan free tier
Free tier dapat memiliki kuota, batas build, jeda proyek tidak aktif, batas storage/egress, dan tanpa SLA/backup tertentu. Verifikasi ketentuan terbaru sebelum launch. Siapkan export/backup mandiri dan rencana upgrade bila penggunaan meningkat.
