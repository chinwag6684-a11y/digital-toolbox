# Architecture — Digital Toolbox

**Status:** Difinalisasi pada Phase 2 (2026-12-11). Keputusan stack mengikuti `DECISION_LOG.md`; kondisi aktual repo mengikuti `AUDIT_REPORT.md`.

## 1. Prinsip
- Frontend dibangun sebagai aplikasi web statis agar dapat di-host pada layanan static hosting.
- Backend/database menggunakan layanan terkelola atau server sendiri agar tidak memerlukan VPS atau instalasi Laravel.
- Arsitektur dibuat sederhana untuk MVP, tetapi tidak menaruh business secret di browser.
- Integrasi eksternal berada di service/backend layer, bukan tersebar di komponen UI.

## 2. Stack yang ditetapkan
| Lapisan | Pilihan | Status | Catatan |
|---|---|---|---|
| Frontend | React + Vite + TypeScript (repo existing) | LOCKED (D-01) | Terverifikasi audit: React 19.3, Vite 8.4 |
| UI/styling | CSS per komponen + CSS variables (sistem existing) | Dipertahankan | Tailwind terpasang tetapi tidak digunakan; jangan migrasi styling tanpa persetujuan terpisah |
| Database | MySQL (Express + mysql2/promise, `server/src/`) | LOCKED (D-02, D-29) | `server/src/db.js` connection pool, `server/src/schema.sql` skema lengkap |
| Auth | JWT + bcrypt (`server/src/auth.js`, `server/src/middleware/auth.js`) | LOCKED (D-02, D-08) | Admin-only MVP, role-based access di server |
| File storage | R2 / S3-kompatibel (bukti pembayaran) + server path fallback dev | LOCKED (D-11, D-21) | Bukti pembayaran disimpan privat, akses hanya admin terverifikasi via signed URL |
| Server logic | Express REST API (`server/src/routes/`) | LOCKED (D-02) | Endpoint katalog, order, pembayaran, admin, inquiry |
| Hosting frontend | Cloudflare Workers Static Assets | LOCKED (D-03) | Sesuai `wrangler.jsonc` aktual — bukan Pages terpisah |
| Hosting backend | Express + MySQL (host sendiri, disediakan pemilik) | LOCKED (D-29) | Alamat API ditanam ke frontend via `VITE_API_BASE_URL` |
| Repository | GitHub | LOCKED (D-04) | |
| Coding agent | CodeGeeX / coding agent lain | — | Mengikuti `AGENT_INSTRUCTIONS.md` |

Stack ini adalah hasil finalisasi Phase 2. Perubahan stack setelah ini memerlukan pembaruan `DECISION_LOG.md` (D-16 menjadi preseden konflik yang diselesaikan).

## 3. Diagram alur

Browser → Static frontend hosting (Cloudflare Workers) → Express + MySQL API → MySQL database
Browser → Express API (aksi sensitif/integrasi) → layanan pihak ketiga (WA/email, R2 storage)

### 3.1 Diagram arsitektur sistem (update 2026-12-11)

Diagram berikut mencerminkan kondisi repo aktual. Komponen yang belum aktif ditandai eksplisit — diagram ini **bukan** klaim bahwa semua kotak sudah berjalan.

```mermaid
flowchart LR
    C[Pelanggan: web mobile/desktop<br/>✅ frontend ada, mode demo] --> FE[Frontend React]
    A[Admin: panel web<br/>✅ demo lokal; 🟡 JWT auth menunggu host MySQL] --> FE
    FE --> API[API Express + MySQL<br/>🟡 menunggu host + kredensial]

    API --> CAT[Katalog & paket<br/>✅ demo; 🟡 MySQL menunggu host]
    API --> ORD[Order katalog & form per produk<br/>🔲 RANCANGAN — belum ada kode order]
    API --> REQ[Request Layanan & penawaran<br/>🔲 RANCANGAN]
    API --> PAY[Pembayaran manual<br/>🔲 RANCANGAN — verifikasi admin]
    API --> FUL[Pemenuhan & status<br/>🔲 RANCANGAN]
    API --> ADM[Admin & hak akses<br/>✅ demo; 🟡 auth server menunggu host]
    API --> NOTIF[Notifikasi<br/>🔲 belum ada provider/kredensial]

    CAT --> DB[(Database utama<br/>🟡 MySQL: `server/src/schema.sql` + migrasi 0009/0010, belum diterapkan ke host)]
    ORD --> DB
    REQ --> DB
    PAY --> DB
    FUL --> DB
    ADM --> DB
    NOTIF --> DB

    FUL --> R2[Storage privat: bukti pembayaran, file produk, hasil<br/>🔲 belum ada bucket/kredensial R2]
    NOTIF --> WA[WhatsApp<br/>🔲 provider belum dipilih (D-20)]
    NOTIF --> EMAIL[Email<br/>🔲 provider belum dipilih]
    FUL --> SHIP[Produksi & pencatatan resi<br/>🔲 proses admin manual — belum ada sistem]
```

Bukti aktual di balik penanda:

- **Frontend** (`src/App.tsx`, komponen publik + `admin/`): rute publik dan admin ada dan teruji lokal; data berasal dari demo MSW bila Express + MySQL belum dikonfigurasi (D-18).
- **Katalog**: adapter katalog ada (`src/lib/catalog/catalog.ts`) berdampingan dengan data demo; pemilihan berdasarkan env (I1 di `FEATURE_MATRIX.md`).
- **Order/Request/Pembayaran/Fulfillment/Notifikasi**: tidak ada modul kode, tabel, atau endpoint aktif di server. Kode yang berjudul order hanya draft tak terpakai (`orderApi`/`downloadApi` di `src/lib/api/client.ts` + draft `docs/OPENAPI_CONTRACT.yaml` bagian Orders/Downloads) dan stub `worker/index.ts` yang menjawab `/api/*` dengan `{name: "Cloudflare"}` — ketiganya bukan backend aktif.
- **Database**: target kanonik adalah MySQL via `server/src/schema.sql` (sudah mencakup `payment_proofs`, kolom offer flow) + migration `0009` (database lama) + migration `0010` (`order_details`). Belum ada `.env` production, tidak ada host terhubung.
- **Storage**: R2/S3-kompatibel untuk bukti pembayaran; belum ada bucket maupun kredensial (D-11, D-21).
- **Supabase**: `supabase/migrations/`, `supabase/functions/`, `src/lib/supabase/client.ts` (returns null, deprecated) — **arsip, tidak diaktifkan produksi**.

### 3.2 Resolusi backend: MySQL + Express tunggal (D-29 di-override, MySQL saja produksi)

Repo memuat dua arah backend yang sebelumnya bertentangan:

| Arah | Bukti | Status |
|---|---|---|
| **API eksternal + MySQL** | `server/src/` — Express + mysql2/promise, `schema.sql`, routes orders/catalog/auth/admin/inquiries | **Aktif produksi** (D-02 di-override ke MySQL, D-29 MySQL saja) |
| **Supabase (PostgreSQL + Auth + Storage + Edge Functions)** | `supabase/migrations/`, `supabase/functions/`, `src/lib/supabase/client.ts` (returns null, deprecated) | **Arsip, tidak diaktifkan produksi** |

Keputusan: backend produksi adalah **MySQL + Express tunggal** (keputusan pemilik, override D-29 Supabase). `server/src/` siap digunakan dengan skema orders/pembayaran/produk/kategori/inquiry yang lengkap. Supabase client sudah deprecated (`getSupabaseClient()` returns `null`), migration dan Edge Function Supabase diarsipkan, tidak di-deploy. Cloudflare Worker (`worker/index.ts`) tetap melayani aset statis SPA; panggilan API arahkan ke Express/MySQL backend via `VITE_API_BASE_URL`.

## 4. Batas keamanan
- `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET` hanya di server/secret manager; tidak ada di frontend/repo.
- `JWT_SECRET` untuk verifikasi token admin di `server/src/middleware/auth.js`.
- `VITE_API_BASE_URL` adalah satu-satunya variabel publik frontend (build-time); hanya berisi alamat backend, tidak ada kredensial.
- Jangan pernah mengandalkan penyembunyian tombol sebagai otorisasi.
- Setiap endpoint admin harus memverifikasi role di sisi server (`requireAdmin`).
- Operasi pembayaran (verifikasi bukti) hanya dapat dilakukan admin terautentikasi.
- R2 credentials hanya di server/secret manager; frontend tidak pernah menyentuh kredensial storage.

## 5. Struktur repository

Struktur aktual hasil audit (Phase 1) berbentuk komponen datar per fitur dan dipertahankan:

```text
digital-toolbox/
├── public/                 favicon, mockServiceWorker.js (dev)
├── src/
│   ├── components/         Publik (ProductCard/Grid/Detail, CategoryFilter,
│   │                       ErrorBoundary, Skeleton, ApiStatusIndicator)
│   │   └── admin/          AdminAuth, AdminLogin, AdminLayout,
│   │                       AdminDashboard, AdminProducts (DEMO MSW)
│   ├── data/products.ts    Data demo katalog (interim, D-18)
│   ├── lib/
│   │   ├── api/            client.ts, hooks.ts, provider.tsx, queryClient.ts
│   │   ├── demoAdmin.ts    Kredensial demo (interim, D-18)
│   │   └── env.ts          Validasi environment
│   ├── mocks/              Handler MSW katalog & admin (development saja)
│   ├── App.tsx             Router publik + admin
│   └── main.tsx            Bootstrap aplikasi
├── server/
│   ├── src/                Backend Express + MySQL (produksi)
│   │   ├── db.js           Connection pool mysql2/promise
│   │   ├── schema.sql      Skema lengkap (termasuk 0009 konten)
│   │   ├── migrations/     0009_payment_proofs_and_offers, 0010_customer_answers
│   │   ├── routes/         orders, catalog, auth, admin, inquiries
│   │   ├── auth.js         JWT + bcrypt
│   │   └── middleware/auth.js
│   └── ...
├── worker/index.ts         Stub Cloudflare (bukan backend aplikasi)
├── supabase/               Arsip: Migration + Edge Function TERTULIS, belum diterapkan/dideploy:
│   ├── migrations/         0001_init s.d. 0005_inquiry_workflow (belum di-push)
│   ├── functions/          create-inquiry (kode ada, belum deploy)
│   └── config.toml         project_id lokal; bukan bukti project terhubung
├── .env.example            Template variabel publik (VITE_API_BASE_URL, tanpa nilai rahasia)
├── package.json
└── vite.config.ts / wrangler.jsonc
```

Struktur aktual di atas adalah pola yang sehat untuk skala saat ini dan tidak perlu dirombak. Folder `supabase/` ditambahkan saat setup backend dimulai (arsitektur lama); pemisahan `pages/`/`layouts/`/`modules/` yang semula disarankan tidak diadopsi karena kode existing sudah terstruktur per komponen.

## 6. Deployment target
- Frontend: build menjadi `dist/` (`npm run build`), lalu deploy sebagai Cloudflare Workers Static Assets melalui `wrangler deploy` (script `deploy` sudah ada di `package.json`) dengan `assets.not_found_handling = "single-page-application"`.
- Backend: Express + MySQL di host yang disediakan pemilik; alamat API ditanam ke frontend via `VITE_API_BASE_URL` saat build. Migration `schema.sql` (database baru) atau `0009` + `0010` (database lama) diterapkan sebelum deploy pertama.
- Domain awal: subdomain platform; domain kustom dapat ditambahkan kemudian.
- Periksa batas free tier, kebijakan penggunaan, jeda proyek tidak aktif, kuota, dan kebutuhan backup sebelum menerima pelanggan produksi.
- Build yang dideploy **tidak boleh** memuat halaman demo admin apa adanya (§8, AUDIT_REPORT S-1).

## 7. Hal yang tidak boleh diasumsikan
- Hosting gratis berarti kapasitas tanpa batas.
- Static hosting dapat menjalankan backend server tradisional.
- Semua proses aman bila dilakukan langsung dari browser.
- Free tier menjamin SLA, backup otomatis, atau layanan tanpa jeda.

## 8. Kondisi aktual hasil audit (Phase 1–2, 2026-12-11)

Keadaan repo saat finalisasi: frontend berfungsi sebagai **prototipe demo** (data statis `src/data/products.ts` + MSW untuk admin), API layer katalog/admin terhubung ke handler MSW di development, dan `worker/index.ts` masih stub template. Belum ada host Express + MySQL, database nyata, auth nyata, atau storage R2. Rincian fitur berfungsi vs belum selesai, risiko keamanan (termasuk kredensial demo yang ikut ke bundle produksi), dan daftar gap: `AUDIT_REPORT.md`. Keadaan demo ini adalah interim (D-18) dan tidak mengubah arsitektur target pada dokumen ini.

## 9. Update kebutuhan aktif pemilik proyek (2026-12-11) — order katalog langsung & Request Layanan

Kebutuhan terbaru pemilik proyek menetapkan dua alur transaksional yang **belum ada di kode** dan telah menggeser scope lama D-05/D-17 (inquiry-first, order di luar MVP) yang kini berstatus SUPERSEDED:

- **A. Order katalog langsung:** produk/paket etalase → form singkat sesuai produk → ringkasan disetujui pelanggan → order dibuat → transfer manual → pelanggan konfirmasi via WhatsApp dengan kode order → admin memeriksa transfer → setelah terverifikasi pekerjaan langsung diproses dari data form. Admin **tidak** meminta konfirmasi ulang atas pembelian yang sudah disetujui pelanggan (pengecualian sempit: persetujuan pratinjau akhir desain cetak sebelum produksi, bila dicantumkan pada produk).
- **B. Request Layanan:** kebutuhan di luar etalase → form request (kontak + kebutuhan + consent + pertanyaan kategori) → nomor referensi → admin meninjau dan mengirim penawaran (ruang lingkup, harga, estimasi, ketentuan) → pelanggan menyetujui → baru dibuat order + instruksi transfer. Request bukan order dan tidak menimbulkan tagihan sebelum penawaran disetujui.

Kedua alur tersebut kini merupakan **keputusan terkunci pemilik proyek (2026-12-11)**: D-22 mengaktifkan scope-nya (mensupersede D-17; D-05 superseded oleh D-25/D-26), D-25/D-26 menetapkan Alur A/B, D-27 menetapkan pembayaran manual penuh dengan bukti wajib + verifikasi admin, D-23 menetapkan estimasi wajib per paket dengan tanggal produksi/kirim/tiba yang terpisah untuk cetak, D-28 menetapkan status terpisah + snapshot, D-30 menetapkan notifikasi WhatsApp/email yang dipicu event backend dengan log + retry (provider belum tersedia — tidak ada pengiriman palsu), dan D-21 menetapkan storage privat + tautan terbatas untuk penyerahan file digital lewat email/WhatsApp setelah pembayaran terverifikasi. AI tidak boleh menentukan status pembayaran/order. Penguncian keputusan **bukan** implementasi: tidak ada migration, endpoint, schema, storage, atau kredensial yang dibuat pada tahap dokumentasi ini; implementasi mengikuti tahapan `ROADMAP.md` mulai dari penyediaan host Express + MySQL (Tahap 1).
