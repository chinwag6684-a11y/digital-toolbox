# KNOWN_ISSUES — Digital Toolbox (Fase 0–1)

> **ARSIP HISTORIS (Phase 2, 2026-12-11):** Sebagian isi file ini sudah usang (mis. framework uji kini tersedia, server lokal terverifikasi berjalan). Kondisi aktual, risiko, dan daftar gap terkini berada di `docs/AUDIT_REPORT.md`. Blocker lama K-01 s.d. K-07 terkait backend eksternal gugur seiring keputusan D-02 Supabase (D-16).

> **STATUS TERKINI (2026-12-11):** Seluruh pekerjaan sisi-repo (Phase 5 IMP-01..IMP-11 level kode/persiapan, Fase 1–3 roadmap) selesai. Blocker yang benar-benar tersisa hanya eksternal milik pemilik proyek: (1) pembuatan project Supabase + penerapan migration `0001–0005` + deploy Edge Function + pengisian `.env` lokal (prosedur `docs/SUPABASE_SETUP_AND_VERIFICATION.md`); (2) akun Cloudflare + secret GitHub Actions untuk staging (IMP-11). Keputusan pembayaran D-06 masih OPEN dan tidak menghalangi MVP inquiry-first. Item K-01..K-10 di bawah adalah arsip Fase 0–1 dan tidak lagi menjadi daftar masalah aktif.

## Tujuan

Catat masalah dan blocker berdasarkan bukti repo dan output command aktual. Fase 0 selesai; pekerjaan Fase 1 UI sedang berlangsung. File ini diperbarui seiring berkembangnya proyek.

---

## Masalah Prioritas Tinggi (Blocker)

| ID | Masalah | Dampak | Bukti | Penyelesaian yang Diperlukan |
|----|---------|--------|-------|------------------------------|
| K-01 | **URL API eksternal tidak ditemukan.** Backend eksternal ditetapkan keputusan A-01, tetapi `VITE_API_BASE_URL` dan kredensial koneksi tidak ada dalam repo. | Tidapat dapat memverifikasi ketersediaan backend atau mengintegrasikan frontend ke API. | Tidak ada `.env`, `.dev.vars`, `.env.example`, atau konfigurasi API client di repo. | Pemilik proyek harus memberikan `VITE_API_BASE_URL` dan detail koneksi backend eksternal (P-01). |
| K-02 | **Health check endpoint tidak ditemukan.** Tidak ada `/health`, `/healthz`, atau `/ping` di repo. | Tidak dapat memverifikasi ketersediaan backend API eksternal. | Tidak ada route health check di `worker/index.ts` atau konfigurasi lain. | Backend eksternal harus menyediakan health check yang dapat diverifikasi (P-02). |
| K-03 | **Kontrak endpoint tidak ditemukan.** Tidak ada endpoint katalog, produk, order, auth, pembayaran, atau upload di repo. Hanya `/api/` stub di `worker/index.ts` yang mengembalikan `{ name: "Cloudflare" }`. | Tidak dapat mengintegrasikan fitur toko (katalog, keranjang, checkout, pembayaran) ke backend. | `worker/index.ts` hanya stub starter. | Backend eksternal harus menyediakan dokumentasi kontrak endpoint (OpenAPI/Swagger) (P-03). |
| K-04 | **Schema MySQL tidak ditemukan.** Tidak ada file schema atau migrasi dalam repo. MySQL eksternal ditetapkan A-02, tetapi schema dan kredensialnya tidak ada. | Tidak dapat mendefinisikan struktur data produk, order, pelanggan, admin. | Tidak ada file `.sql`, `schema.prisma`, `drizzle.config`, atau folder `drizzle/`. | Pemilik proyek harus memberikan schema database MySQL yang digunakan backend (P-04). |
| K-05 | **Session cookie belum diimplementasikan.** Tidak ada implementasi session cookie/HttpOnly/Secure/SameSite/CSRF di repo. | Tidak dapat melindungi halaman admin, keranjang, atau pesanan pelanggan. | Tidak ada route auth, session cookie, atau role-based access di repo. | Konfirmasi implementasi session cookie yang sudah ada untuk admin; terapkan pola yang sama untuk pelanggan (P-05). |

| K-06 | **Storage Fase 10 tidak terverifikasi.** Tidak ada binding R2/KV atau endpoint upload/download di repo. Storage ditetapkan A-03, tetapi implementasi belum ada. | Tidak dapat mengunggah bukti pembayaran atau mengunduh file digital. | `wrangler.jsonc` tidak memiliki `[[r2_buckets]]` atau `[[kv_namespaces]]`. | Konfirmasi lokasi dan kredensial storage yang terhubung ke Product File Management Fase 10 (P-06). |
| K-07 | **Backend/database eksternal belum dapat diverifikasi dari repo ini.** | Integrasi API belum dapat dilakukan, tetapi pekerjaan UI dapat terus berjalan dengan penandaan data contoh yang jelas. | Tidak ada bukti akses ke backend eksternal dalam repo. | Minta URL API, kontrak OpenAPI, skema yang relevan, serta akses development/staging kepada pengelola backend. |
| K-08 | **Server lokal tidak berhasil dibuka di lingkungan pemeriksaan ini.** | Preview desktop/mobile belum dapat diperiksa secara visual melalui browser lokal. | `npm run dev`/preview gagal merespons port 5174; Wrangler mencatat EPERM saat menulis ke AppData. | Jalankan `npm run dev` pada terminal Cline/lokal pemilik proyek dan periksa di browser pada desktop serta lebar 390px. |

---

## Masalah Prioritas Menengah

| ID | Masalah | Dampak | Bukti | Penyelesaian yang Diperlukan |
|----|---------|--------|-------|------------------------------|
| K-06 | Tidak ada framework uji otomatis (Vitest/Jest/Playwright). | Tidak dapat menjalankan unit, integration, atau E2E test otomatis. | Tidak ada devDependency untuk framework uji di `package.json`; tidak ada file `*.test.*`. | Perlu ditambahkan sebelum Fase 6 (P-06). |
| K-09 | `App.tsx` masih menggunakan data katalog statis (ilustrasi emoji), bukan API. | Data produk hanya contoh untuk tampilan dan transaksi tidak nyata. | `App.tsx` mendefinisikan `PRODUCTS` sebagai array statis di dalam file. | Sambungkan ke API setelah URL dan kontrak endpoint tersedia. |
| K-08 | Tidak ada dokumentasi operasi, backup, atau prosedur rollback. | Tidak dapat memastikan kelangsungan layanan saat produksi. | Tidak ada file dokumentasi operasional di repo. | Akan dibuat pada Fase 6. |

---

## Masalah Prioritas Rendah

| ID | Masalah | Dampak | Bukti | Penyelesaian yang Diperlukan |
|----|---------|--------|-------|------------------------------|
| K-09 | `install1.txt` dan `install2.txt` adalah catatan instalasi npm yang tidak relevan teknis. | Tidak ada dampak teknis, hanya file sampah. | File ada di root repo. | Dapat dihapus jika diinginkan. |
| K-10 | `worker-configuration.d.ts` memiliki 652 KB dengan banyak tipe module wildcard (`*.txt`, `*.html`, dll.). | File besar, sebagian besar tidak digunakan secara langsung. | Dihasilkan oleh `wrangler types`. | Biasa, tidak perlu tindakan. |

---

## Status Verifikasi Fase 0

| Item Verifikasi | Status | Bukti |
|-----------------|--------|-------|
| URL API eksternal | **BLOCKER: tidak ditemukan** | Tidak ada `VITE_API_BASE_URL` atau konfigurasi API client di repo |
| Health check endpoint | **BLOCKER: tidak ditemukan** | Tidak ada route `/health`, `/healthz`, atau `/ping` |
| Kontrak endpoint katalog/order/auth/pembayaran/upload | **BLOCKER: tidak ditemukan** | Hanya `/api/` stub di `worker/index.ts` |
| MySQL schema/migrasi | **BLOCKER: tidak ditemukan** | Tidak ada file schema atau migrasi di repo |
| Session cookie implementasi | **BLOCKER: belum diimplementasikan** | Tidak ada route auth atau session cookie di repo |
| Storage Fase 10 | **BLOCKER: tidak ditemukan** | Tidak ada binding R2/KV atau endpoint upload/download |
| Build (`npm run build`) | **LULUS** | `tsc -b && vite build` berhasil, tidak ada error TypeScript |
| Lint (`npm run lint`) | **LULUS** | `oxlint`: 0 warnings, 0 errors, 5 files |

---

## Catatan

- Tidak ada nilai secret yang dibaca atau ditampilkan dalam dokumen ini; hanya nama variabel yang dicatat.
- UI storefront sudah diperbarui; tidak ada perubahan schema atau database.
- Tidak ada deploy yang dilakukan.
- Semua blocker di atas adalah blocker eksternal — backend API dan MySQL eksternal perlu dikonfirmasi oleh pemilik proyek sebelum Fase 1 dapat dimulai.
