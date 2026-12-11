# Decision Log — Digital Toolbox

Status: difinalisasi pada Phase 2 (2026-12-11) berdasarkan `AUDIT_REPORT.md` dan keputusan pemilik proyek. Keputusan berstatus PROPOSED/OPEN belum boleh dianggap final.

File ini adalah **Decision Log kanonik** proyek. `DECISION_LOG.md` di root repo adalah log kerja historis Fase 0 (keputusan A-01 s.d. A-07, P-01 s.d. P-07) dan dipertahankan sebagai arsip; pemetaannya ke keputusan di bawah dicatat pada D-16 s.d. D-19.

| ID | Topik | Keputusan | Status | Dasar / catatan |
|---|---|---|---|---|
| D-01 | Frontend | React + Vite + TypeScript, pertahankan repository existing | LOCKED | Audit Phase 1 (2026-12-11) membuktikan repo layak: build/lint/test hijau. Disahkan pada finalisasi Phase 2. |
| D-02 | Backend/database | Supabase PostgreSQL + Auth + Storage | LOCKED | Keputusan pemilik proyek 2026-12-11. Menggantikan keputusan lama A-01/A-02 (API eksternal + MySQL) — lihat D-16. |
| D-03 | Hosting frontend | Cloudflare Workers Static Assets sesuai `wrangler.jsonc` aktual (bukan Cloudflare Pages terpisah) | LOCKED | Konfigurasi repo terverifikasi audit: `assets.not_found_handling = single-page-application`, `run_worker_first = ["/api/*"]`. |
| D-04 | Source control | GitHub | LOCKED | Remote `origin/main` terverifikasi; commit `bdf5be0` (2026-12-11) mengamankan pekerjaan Fase 0–4 yang sebelumnya uncommitted. |
| D-05 | Model bisnis | Katalog + inquiry/consultation terlebih dahulu | LOCKED | Keputusan pemilik proyek 2026-12-11. Order/pembayaran = masa depan (D-17). |
| D-06 | Pembayaran online | Ditunda sampai alur penjualan dan legal/operasional jelas | OPEN | Tetap OPEN — belum diputuskan pada Phase 2. |
| D-07 | Multi-tenant | Tidak masuk MVP | LOCKED | Konsekuensi scope MVP D-05. |
| D-08 | Role | MVP cukup **Admin**; tanpa akun customer dan tanpa policy operator aktif. Fungsi database `is_operator_or_admin()` disiapkan agar operator dapat diaktifkan kelak tanpa perubahan skema. Akun customer = pasca-MVP (P1) | LOCKED | Diputuskan atas delegasi eksplisit pemilik proyek 2026-12-11 untuk melanjutkan Phase 3–5 tanpa approval berulang. Rationale: inquiry-first tidak membutuhkan akun pelanggan; memperkecil permukaan keamanan MVP. `SECURITY_MATRIX.md` tetap menjadi desain target bila peran ditambah. |
| D-09 | Currency | **IDR untuk MVP** (`currency_code` default `IDR`); multi-currency pasca-MVP bila kebutuhan bisnis terbukti | LOCKED | Diputuskan atas delegasi pemilik proyek 2026-12-11. |
| D-10 | Timezone | Simpan UTC; tampilan Asia/Jakarta untuk operasi Indonesia | LOCKED | Dikunci atas delegasi pemilik proyek 2026-12-11 (sebelumnya PROPOSED sejak baseline). |
| D-11 | File storage | Supabase Storage; bucket private untuk file pelanggan | LOCKED | Konsekuensi D-02. Menggantikan A-03 (storage Fase 10 lama). |
| D-12 | Deployment | Static frontend + managed backend, tanpa Laravel/VPS pada tahap awal | LOCKED | Konsekuensi D-02 + D-03. |
| D-13 | Secrets | Hanya server/secret manager; tidak ada secret privat di frontend/repo | LOCKED | Tidak berubah. |
| D-14 | Data persistence | Database sebagai source of truth; localStorage hanya untuk preferensi UI non-kritis | LOCKED | Tidak berubah. |
| D-15 | Scope | MVP dahulu; modul lanjutan masuk roadmap setelah gate | LOCKED | Tidak berubah. |
| D-16 | Keputusan lama A-01/A-02 | API eksternal existing + MySQL eksternal **SUPERSEDED** oleh D-02 (Supabase) | SUPERSEDED | Alasan: resolusi konflik antara baseline `docs/` dan log kerja root; diputuskan pemilik proyek 2026-12-11. Konsekuensi: item terbuka lama P-01 s.d. P-04 (URL API, akses backend, kontrak endpoint eksternal, schema MySQL) **gugur** dan digantikan pekerjaan setup Supabase (DT-004). |
| D-17 | Scope order transaksional | Keranjang, checkout, pembayaran, unduhan file **di luar MVP** | LOCKED (scope) | Kode saat ini memuat draft bersifat future (`orderApi`/`downloadApi` di `src/lib/api/client.ts`, `docs/OPENAPI_CONTRACT.yaml` bagian Orders/Downloads). Draft tersebut bukan acceptance criteria MVP dan tidak boleh dianggap scope yang disetujui. |
| D-18 | Keadaan demo saat ini | Data statis + MSW adalah keadaan interim development, bukan arsitektur produksi | LOCKED (catatan) | Admin produksi wajib Supabase Auth + RLS. Halaman login demo (/admin/login) beserta kredensial demo tidak boleh terdeploy apa adanya (AUDIT_REPORT.md S-1). |
| D-19 | Pemetaan A-03 s.d. A-07 | A-03 → D-11; A-04 (session cookie) → Supabase Auth dengan prinsip "tidak ada token auth di localStorage" dipertahankan; A-05 (secret) → D-13; A-06 (Vitest + Playwright) dipertahankan; A-07 (TanStack Query) dipertahankan | Terpetakan | Log root ditandai arsip historis; keputusan yang dipertahankan dinyatakan ulang agar tidak ada dua sumber kebenaran. |
| D-20 | Penyedia notifikasi WhatsApp | **PROPOSED:** Meta WhatsApp Cloud API atau gateway lokal (Fonnte/WABLAS); kredensial hanya di server | OPEN | Dibutuhkan untuk alur order per kategori (`docs/ORDER_FLOWS_BY_CATEGORY.md`). Menunggu pilihan pemilik proyek + kredensial. |
| D-21 | Pengiriman produk digital | **PROPOSED:** Supabase Storage private + signed URL berumur terbatas sebagai utama; tautan Google Drive hanya fallback terkontrol | OPEN | Permintaan awal menyebut link Drive via WA/email. Perlu keputusan demi keamanan dan masa berlaku akses. |
| D-22 | Aktivasi checkout/pembayaran | **PROPOSED:** checkout per kategori diaktifkan setelah D-06, legal, dan operasional jelas; mengubah D-17 | OPEN | Requirement pemilik 2026-12-11 (order per kategori). D-17 tetap LOCKED sampai keputusan ini disetujui. |
| D-23 | SLA produksi & tanggal paling lambat | **PROPOSED:** admin mengisi SLA per produk; sistem menampilkan estimasi selesai dan tanggal kirim dalam Asia/Jakarta | OPEN | Terutama undangan cetak. Menunggu angka SLA dari pemilik. |
| D-24 | Akses pelanggan untuk order | **PROPOSED:** guest order via `order_code` + token acak; akun pelanggan penuh pasca-MVP | OPEN | Menjaga D-08 (MVP admin-only) sambil memungkinkan pelanggan melihat status order. |

## Aturan perubahan
- Setiap keputusan memiliki ID.
- Perubahan keputusan harus mencatat alasan, dampak, tanggal, dan keputusan pengganti.
- Jangan menghapus keputusan lama; tandai `SUPERSEDED` dan tautkan ke keputusan baru.

## Riwayat perubahan
- **2026-12-11 (Phase 2):** D-01, D-03, D-04, D-07, D-11, D-12 disahkan LOCKED berdasarkan audit + konfigurasi aktual; D-02 dan D-05 dikunci berdasarkan keputusan eksplisit pemilik proyek; D-06, D-08, D-09 tetap OPEN; D-10 tetap PROPOSED; D-16 s.d. D-19 ditambahkan untuk merekonsiliasi log lama A-01 s.d. A-07 dan menegaskan scope MVP inquiry-first.
- **2026-12-11 (Phase 3–5, delegasi lanjutan):** Pemilik proyek mendelegasikan seluruh kelanjutan pekerjaan tanpa approval per langkah. Atas delegasi itu D-08 dikunci (MVP Admin-only; customer pasca-MVP), D-09 dikunci (IDR), D-10 dikunci (UTC simpan, Asia/Jakarta tampil). D-06 (pembayaran) tetap OPEN karena bergantung pada keputusan legal/operasional di luar dokumen dan di luar MVP.
