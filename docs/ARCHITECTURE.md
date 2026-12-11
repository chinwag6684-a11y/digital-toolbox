# Architecture — Digital Toolbox

**Status:** Difinalisasi pada Phase 2 (2026-12-11). Keputusan stack mengikuti `DECISION_LOG.md`; kondisi aktual repo mengikuti `AUDIT_REPORT.md`.

## 1. Prinsip
- Frontend dibangun sebagai aplikasi web statis agar dapat di-host pada layanan static hosting.
- Backend/database menggunakan layanan terkelola agar tidak memerlukan VPS atau instalasi Laravel.
- Arsitektur dibuat sederhana untuk MVP, tetapi tidak menaruh business secret di browser.
- Integrasi eksternal berada di service/backend layer, bukan tersebar di komponen UI.

## 2. Stack yang ditetapkan
| Lapisan | Pilihan | Status | Catatan |
|---|---|---|---|
| Frontend | React + Vite + TypeScript (repo existing) | LOCKED (D-01) | Terverifikasi audit: React 19.3, Vite 8.4 |
| UI/styling | CSS per komponen + CSS variables (sistem existing) | Dipertahankan | Tailwind terpasang tetapi tidak digunakan; jangan migrasi styling tanpa persetujuan terpisah |
| Database | Supabase PostgreSQL | LOCKED (D-02) | Belum disetup — pekerjaan Fase 1 (DT-004) |
| Auth | Supabase Auth | LOCKED (D-02) | RLS + role check di server/database (§4) |
| File storage | Supabase Storage, bucket private | LOCKED (D-11) | |
| Server logic | Supabase Edge Functions / database functions bila diperlukan | PROPOSED | Hanya bila kebutuhan inquiry/validasi server membutuhkannya |
| Hosting frontend | Cloudflare Workers Static Assets | LOCKED (D-03) | Sesuai `wrangler.jsonc` aktual — bukan Pages terpisah |
| Repository | GitHub | LOCKED (D-04) | |
| Coding agent | CodeGeeX / coding agent lain | — | Mengikuti `AGENT_INSTRUCTIONS.md` |

Stack ini adalah hasil finalisasi Phase 2. Perubahan stack setelah ini memerlukan pembaruan `DECISION_LOG.md` (D-16 menjadi preseden konflik yang diselesaikan).

## 3. Diagram alur

Browser → Static frontend hosting → Supabase Auth/API → PostgreSQL/Storage  
Browser → Edge Function (aksi sensitif/integrasi) → layanan pihak ketiga

### 3.1 Diagram arsitektur sistem (update 2026-12-11)

Diagram berikut disesuaikan dari usulan pemilik proyek agar mencerminkan kondisi repo aktual. Komponen yang belum aktif ditandai eksplisit — diagram ini **bukan** klaim bahwa semua kotak sudah berjalan.

```mermaid
flowchart LR
    C[Pelanggan: web mobile/desktop<br/>✅ frontend ada, mode demo] --> FE[Frontend React]
    A[Admin: panel web<br/>✅ demo lokal; 🟡 Supabase Auth menunggu project] --> FE
    FE --> API[API aplikasi / backend]

    API --> CAT[Katalog & paket<br/>✅ demo; 🟡 PostgREST menunggu project]
    API --> ORD[Order katalog & form per produk<br/>🔲 RANCANGAN — belum ada kode order]
    API --> REQ[Request Layanan & penawaran<br/>🔲 RANCANGAN]
    API --> PAY[Pembayaran manual<br/>🔲 RANCANGAN — verifikasi admin]
    API --> FUL[Pemenuhan & status<br/>🔲 RANCANGAN]
    API --> ADM[Admin & hak akses<br/>✅ demo; 🟡 RLS menunggu project]
    API --> NOTIF[Notifikasi<br/>🔲 belum ada provider/kredensial]

    CAT --> DB[(Database utama<br/>🟡 Supabase: migration tertulis, belum diterapkan)]
    ORD --> DB
    REQ --> DB
    PAY --> DB
    FUL --> DB
    ADM --> DB
    NOTIF --> DB

    FUL --> FILE[Storage privat: brief, file produk, hasil<br/>🔲 belum ada bucket/implementasi]
    NOTIF --> WA[WhatsApp<br/>🔲 provider belum dipilih (D-20)]
    NOTIF --> EMAIL[Email<br/>🔲 provider belum dipilih]
    FUL --> SHIP[Produksi & pencatatan resi<br/>🔲 proses admin manual — belum ada sistem]
```

Bukti aktual di balik penanda:

- **Frontend** (`src/App.tsx`, komponen publik + `admin/`): rute publik dan admin ada dan teruji lokal; data berasal dari demo MSW bila Supabase belum dikonfigurasi (D-18).
- **Katalog**: adapter Supabase ada (`src/lib/catalog/catalog.ts`, baca PostgREST produk `published`) berdampingan dengan data demo; keduanya tidak aktif bersamaan — pemilihan berdasarkan env (I1 di `FEATURE_MATRIX.md`).
- **Order/Request/Pembayaran/Fulfillment/Notifikasi**: tidak ada modul kode, tabel, atau endpoint. Kode yang berjudul order hanya draft tak terpakai (`orderApi`/`downloadApi` di `src/lib/api/client.ts` + draft `docs/OPENAPI_CONTRACT.yaml`) dan stub `worker/index.ts` yang menjawab `/api/*` dengan `{name: "Cloudflare"}` — ketiganya bukan backend aktif.
- **Database**: target kanonik D-02 adalah Supabase PostgreSQL; file migration `0001–0005` tertulis tetapi belum diterapkan ke project mana pun (tidak ada `.env`, tidak ada project terhubung).
- **Storage**: belum ada bucket maupun kode unggah/unduh (D-11 baru keputusan; implementasi = IMP-14).

### 3.2 Resolusi backend: Supabase tunggal (D-29 LOCKED, 2026-12-11)

Repo memuat dua arah backend yang bertentangan:

| Arah | Bukti | Status |
|---|---|---|
| **API eksternal + MySQL** | Dokumen arsip root: `PROJECT_STATUS.md` (A-01/A-02), `DECISION_LOG.md` root (A-01 s.d. A-07), `KNOWN_ISSUES.md` (K-01 s.d. K-07: URL API/schema MySQL tidak ditemukan) | Historis. **Tidak ada implementasi kode** yang menghubungi API eksternal/MySQL mana pun; `VITE_API_BASE_URL` hanya menunjuk MSW pada dev. |
| **Supabase (PostgreSQL + Auth + Storage + Edge Functions)** | D-02 LOCKED + D-16 SUPERSEDED di `DECISION_LOG.md`; kode aktual: `src/lib/supabase/client.ts`, `supabase/migrations/0001–0005`, `supabase/functions/create-inquiry/`, adapter katalog/admin Supabase | Arah implementasi aktif pada kode, tetapi **belum terhubung** ke project nyata. |

Keputusan: konflik **terselesaikan 2026-12-11 oleh pemilik proyek (D-29 LOCKED)** — Supabase adalah satu-satunya backend/database utama untuk seluruh proyek termasuk fase order, karena repo sudah memiliki Supabase client, migration awal, adapter, dan Edge Function. Keputusan lama API eksternal/MySQL dinyatakan **SUPERSEDED untuk proyek ini**: arsip dokumen/kodenya dipertahankan sebagai riwayat, tidak dihapus, tidak diaktifkan, dan backend kedua tidak dibangun. Penguncian ini adalah keputusan arsitektur — project Supabase tetap belum dibuat/dihubungkan dan migration tetap belum diterapkan sampai Tahap 1 pada `ROADMAP.md` dijalankan pemilik akun (prosedur `SUPABASE_SETUP_AND_VERIFICATION.md`).

## 4. Batas keamanan
- `SUPABASE_URL` dan anon/publishable key boleh digunakan di frontend sesuai panduan platform, dengan RLS aktif.
- `service_role` key, payment secret, SMTP secret, webhook secret, dan token privat hanya di server/secret manager.
- Jangan pernah mengandalkan penyembunyian tombol sebagai otorisasi.
- Setiap tabel yang dapat diakses dari client harus memiliki RLS policy yang diuji.
- Operasi admin harus memverifikasi role di sisi server/database.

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
├── worker/index.ts         Stub Cloudflare (bukan backend aplikasi)
├── docs/                   Dokumentasi proyek (folder ini)
├── e2e/                    Pengujian Playwright
├── supabase/               Migration + Edge Function TERTULIS, belum diterapkan/dideploy:
│   ├── migrations/         0001_init s.d. 0005_inquiry_workflow (belum di-push)
│   ├── functions/          create-inquiry (kode ada, belum deploy)
│   └── config.toml         project_id lokal; bukan bukti project terhubung
├── .env.example            Template variabel publik Supabase (tanpa nilai rahasia)
├── package.json
└── vite.config.ts / wrangler.jsonc
```

Struktur aktual di atas adalah pola yang sehat untuk skala saat ini dan tidak perlu dirombak. Folder `supabase/` ditambahkan saat setup backend dimulai; pemisahan `pages/`/`layouts/`/`modules/` yang semula disarankan tidak diadopsi karena kode existing sudah terstruktur per komponen.

## 6. Deployment target
- Frontend: build menjadi `dist/` (`npm run build`), lalu deploy sebagai Cloudflare Workers Static Assets melalui `wrangler deploy` (script `deploy` sudah ada di `package.json`) dengan `assets.not_found_handling = "single-page-application"` dan `run_worker_first = ["/api/*"]` seperti `wrangler.jsonc` aktual.
- Backend: Supabase managed services (D-02) — belum disetup.
- Domain awal: subdomain platform; domain kustom dapat ditambahkan kemudian.
- Periksa batas free tier, kebijakan penggunaan, jeda proyek tidak aktif, kuota, dan kebutuhan backup sebelum menerima pelanggan produksi.
- Build yang dideploy **tidak boleh** memuat halaman demo admin apa adanya (§8, AUDIT_REPORT S-1).

## 7. Hal yang tidak boleh diasumsikan
- Hosting gratis berarti kapasitas tanpa batas.
- Static hosting dapat menjalankan backend server tradisional.
- Semua proses aman bila dilakukan langsung dari browser.
- Free tier menjamin SLA, backup otomatis, atau layanan tanpa jeda.

## 8. Kondisi aktual hasil audit (Phase 1–2, 2026-12-11)

Keadaan repo saat finalisasi: frontend berfungsi sebagai **prototipe demo** (data statis `src/data/products.ts` + MSW untuk admin), API layer katalog/admin terhubung ke handler MSW di development, dan `worker/index.ts` masih stub template. Belum ada Supabase, database, auth nyata, atau storage. Rincian fitur berfungsi vs belum selesai, risiko keamanan (termasuk kredensial demo yang ikut ke bundle produksi), dan daftar gap: `AUDIT_REPORT.md`. Keadaan demo ini adalah interim (D-18) dan tidak mengubah arsitektur target pada dokumen ini.

## 9. Update kebutuhan aktif pemilik proyek (2026-12-11) — order katalog langsung & Request Layanan

Kebutuhan terbaru pemilik proyek menetapkan dua alur transaksional yang **belum ada di kode** dan telah menggeser scope lama D-05/D-17 (inquiry-first, order di luar MVP) yang kini berstatus SUPERSEDED:

- **A. Order katalog langsung:** produk/paket etalase → form singkat sesuai produk → ringkasan disetujui pelanggan → order dibuat → transfer manual → pelanggan konfirmasi via WhatsApp dengan kode order → admin memeriksa transfer → setelah terverifikasi pekerjaan langsung diproses dari data form. Admin **tidak** meminta konfirmasi ulang atas pembelian yang sudah disetujui pelanggan (pengecualian sempit: persetujuan pratinjau akhir desain cetak sebelum produksi, bila dicantumkan pada produk).
- **B. Request Layanan:** kebutuhan di luar etalase → form request (kontak + kebutuhan + consent + pertanyaan kategori) → nomor referensi → admin meninjau dan mengirim penawaran (ruang lingkup, harga, estimasi, ketentuan) → pelanggan menyetujui → baru dibuat order + instruksi transfer. Request bukan order dan tidak menimbulkan tagihan sebelum penawaran disetujui.

Kedua alur tersebut kini merupakan **keputusan terkunci pemilik proyek (2026-12-11)**: D-22 mengaktifkan scope-nya (mensupersede D-17; D-05 superseded oleh D-25/D-26), D-25/D-26 menetapkan Alur A/B, D-27 menetapkan pembayaran manual penuh dengan bukti wajib + verifikasi admin, D-23 menetapkan estimasi wajib per paket dengan tanggal produksi/kirim/tiba yang terpisah untuk cetak, D-28 menetapkan status terpisah + snapshot, D-30 menetapkan notifikasi WhatsApp/email yang dipicu event backend dengan log + retry (provider belum tersedia — tidak ada pengiriman palsu), dan D-21 menetapkan storage privat + tautan terbatas untuk penyerahan file digital lewat email/WhatsApp setelah pembayaran terverifikasi. AI tidak boleh menentukan status pembayaran/order. Penguncian keputusan **bukan** implementasi: tidak ada migration, endpoint, schema, storage, atau kredensial yang dibuat pada tahap dokumentasi ini; implementasi mengikuti tahapan `ROADMAP.md` mulai dari fondasi project Supabase (Tahap 1).
