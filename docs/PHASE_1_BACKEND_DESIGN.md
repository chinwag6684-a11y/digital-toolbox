# Rancangan Implementasi Phase 1 — Fondasi Backend DigitalBox

**Status: DRAF UNTUK DITINJAU PEMILIK — bukan keputusan, bukan implementasi.**
Keputusan pemilik 2026-12-11 yang sudah diberikan: **K7 = A** (taksonomi diperluas sekarang,
migration 0009 termasuk Phase 1), **K4 = A** (migrasi form bertahap dengan fallback + dual-run),
**K3 = tetap D-08 Admin-only** (tanpa proposal RBAC; migration opsional 0016 tidak dibangun).
K1 (D-27) dan K5 (D-28) tetap LOCKED dan tidak dibuka kembali. Gerbang 0 belum lulus — lihat §14.
Dokumen ini tidak mengubah kode, skema, atau keputusan apa pun. Cabang yang bergantung pada
keputusan pemilik ditandai `[KEPUTUSAN PEMILIK: Kx]` dengan alternatifnya; tidak ada cabang
yang dipilih diam-diam. Kerangka acuan: `DIGITALBOX_BACKEND_AUDIT.md` (Langkah 1, commit
`8eb3d9e`), `DECISION_LOG.md` (D-08, D-27, D-28, D-29 terkunci), `ROADMAP.md`,
`SUPABASE_SETUP_AND_VERIFICATION.md`, dan Master Development Prompt Backend DigitalBox
(dokumen prompt tidak disimpan sebagai file di repo; isinya dikutip sebagai acuan eksternal).

## 1. Tujuan, ruang lingkup, kriteria selesai

**Tujuan Phase 1 (Master §33):** admin dapat membuat kategori, produk, template produk,
template form dinamis, variasi, aturan harga, dan paket **tanpa coding** — fondasi
konfigurasi yang akan menopang Phase 2 (order/transaksi).

**Dalam ruang lingkup Phase 1:**
1. Gerbang 0: project Supabase nyata + migration `0001–0008` terpasang + RLS teruji.
2. Taksonomi produk eksplisit `[K7]` dan template produk berversi.
3. Form Builder: template form berversi, field + kondisi, pratinjau, publikasi.
4. Submisi form terstruktur (`form_answers`) menggantikan teks bebas bertahap.
5. Variasi produk + pricing rules + kalkulator harga server-side (+ price history).
6. Package builder multi-produk dengan snapshot komponen.
7. Transisi bertahap dari field kategori hardcoded (Ebook/Undangan/Website) tanpa
   menghilangkan kompatibilitas data lama.

**Di luar Phase 1:** order/checkout, pembayaran, storage berkas pelanggan, notifikasi,
tracking halaman, workflow engine penuh, vendor/shipping, AI, subscription, RBAC 10 role
`[K3]`, analytics transaksi (Phase 2–5). Submit pelanggan pada Phase 1 tetap **inquiry**
sampai Phase 2 — bukan order.

**Kriteria selesai Phase 1** (semua diverifikasi, bukan berdasarkan tampilan UI):
- Admin membuat kategori baru dari dashboard; kategori tampil di frontend via API.
- Admin membuat produk dengan tipe/model/fulfillment/template; produk `published` tampil publik.
- Admin membuat template form (field, required, kondisi), menerbitkannya, dan sebuah produk
  memakai versi tertentu; frontend membentuk form dari konfigurasi API; server memvalidasi
  ulang jawaban per-field (negatif diuji).
- Harga kombinasi variasi/jumlah/add-on dihitung **di server** dan cocok dengan skenario uji;
  kalkulator mengembalikan rincian komponen (tanpa tabel order dan tanpa persistensi kalkulasi
  pada Phase 1); perubahan harga tercatat di `price_history` dan tidak mengubah versi
  template/paket yang sudah terbit (snapshot order penuh menunggu Phase 2).
- Paket multi-produk (wajib/opsional/add-on) dibuat admin; total dihitung server; snapshot
  komponen tersimpan.
- RLS teruji per role yang aktif sesuai `[K3]`; tidak ada secret di frontend/bundle.
- Migration aditif berurutan, dapat diterapkan pada project kosong; kegagalan diperbaiki
  dengan migration forward-fix baru — **tidak ada rollback/downgrade otomatis** (pola repo).

## 2. Fakta repo saat ini (bukan rancangan)

- Backend target Supabase (D-29); **aktif hari ini hanya demo MSW**. Migration `0001–0008`
  dan `create-inquiry` tertulis, belum diterapkan (Gerbang 0 belum lulus).
- Skema fondasi: `profiles`, `categories`, `products` (`product_type` 4 nilai), `product_plans`,
  `inquiries`, `inquiry_events` + jsonb `ebook_details`/`undangan_desain_details`/`website_details`.
- Field pelanggan hardcoded: `inquiryFields.ts` per `orderFlow` + builder khusus
  Ebook/Undangan/Website di `InquiryForm.tsx`; jawaban digabung ke `inquiries.message`.
- Perilaku yang **tidak boleh berubah** oleh Phase 1: detail Ebook/Undangan/Website admin +
  intake pelanggan, perilaku slug (dipertahankan/diturunkan), badge DEMO pada jalur demo.

## 3. Arsitektur target (tetap Supabase, D-29)

```
Frontend SPA (React)
  ├─ katalog/form publik ── PostgREST (RLS anon: hanya published) ── PostgreSQL
  ├─ kartu/detail/form dinamis ── konfigurasi template versi terbit (API baca)
  └─ submit ── Edge Function (validasi server) ── form_submissions/form_answers (+ inquiry compat)
Admin dashboard ── PostgREST + RLS admin (D-08) ── CRUD config/template/pricing/packages
Edge Functions (Deno, service-role hanya di server)
  ├─ create-inquiry (ada) → diperluas/dipertahankan kompatibel
  ├─ get-product-form-config (atau PostgREST read policy untuk versi terbit)
  └─ calculate-price (validasi kepemilikan variasi/paket, hitung server, tanpa persist order)
Storage (Phase 2) — tidak dibangun pada Phase 1 kecuali bucket config internal bila perlu
```

Prinsip: konfigurasi adalah **data** (tabel + versi), bukan kode. Frontend tidak pernah
menghitung harga final yang dipercaya; server menghitung ulang. Demo MSW dipertahankan
sebagai jalur pengembangan sampai Gerbang 0 lulus, lalu diganti adapter yang sama.

## 4. Rancangan data konseptual

Semua tabel baru: PK uuid, FK, `created_at/updated_at`, RLS sejak awal, index untuk jalur
kueri utama. Penomoran migration melanjutkan `0009+` (satu perhatian per migration, §8).

### 4.1 Taksonomi & template produk — Cabang A dipilih pemilik (**D-31 LOCKED**, checkpoint “K7” = A)

(Catatan label: “K7” pada checkpoint Phase 1 berarti taksonomi produk; ini berbeda dari baris K7
pada tabel konflik audit §7 yang membahas subscription tamu.)

Cabang A (perluasan eksplisit, sesuai Master §6) — **jalur yang dipilih**: (migration 0009 termasuk Phase 1)
- `products` tambah: `product_type` diperluas ke 6 nilai Master (physical/digital/service/
  professional/subscription/hybrid — nama final di spec implementasi), `sales_model`
  (fixed/variable/quantity/package/subscription/pay-per-use/request-quotation/custom-project),
  `fulfillment_type` (internal/vendor/auto-digital/manual-digital/shipping/license/hybrid),
  `template_id`, `template_version`, `form_template_id`, `form_template_version`,
  `workflow_template_id` (nullable, Phase 3), `processing_time_text`, `sku` (unique nullable),
  `base_price_amount` (nullable; harga otoritatif tetap dari pricing rules/plans).
- `product_templates` + `product_template_versions`: nama, tipe/model/fulfillment bawaan,
  daftar field-config bawaan (jsonb tervalidasi aplikasi), versi `int`, status draft/published/archived.
  Produk mengunci `template_version` saat dibuat; versioning melindungi order lama (Master §7).

Cabang B (minimal) — **tidak dipilih**: pertahankan `product_type` 4 nilai + `orderFlow` turunan; template hanya
membungkus field form. Dampak: lebih kecil, tetapi taksonomi Master tidak terpenuhi dan
migrasi kedua akan diperlukan saat Phase 2/4. (Dipertahankan di dokumen hanya sebagai catatan alternatif yang ditolak.)

`product_plans` (paket satu produk saat ini) dipertahankan pada kedua cabang; pada Cabang A
perannya menyatu dengan pricing/package (§4.4–4.5) melalui migrasi data, bukan penghapusan.

### 4.2 Form dinamis (§8 Master)

**Sumber kebenaran (ditetapkan oleh review ini, bukan keputusan bisnis):**
- Saat versi berstatus **draft**: tabel relasional `form_fields` + `form_conditions` adalah
  sumber kebenaran penyuntingan (admin mengedit baris; urutan lewat `display_order`).
- Saat **publish**: satu aksi transaksi menghasilkan snapshot JSONB beku pada
  `form_template_versions` (fields + conditions + options sesuai urutan). Snapshot itu
  menjadi **sumber kebenaran runtime** — dibaca renderer publik dan validasi server untuk
  versi tersebut. Baris relasional milik versi published tidak lagi diubah (ditolak RLS/aplikasi).
- Menjaga konsistensi: snapshot hanya ditulis oleh aksi publish; edit snapshot manual dilarang;
  perubahan apa pun setelah publish = buat versi draft baru. Uji implementasi wajib membuktikan
  snapshot hasil publish identik dengan komposisi baris relasional saat itu (regenerasi + banding).
- `form_answers` menyimpan `field_key`, `field_type`, dan nilai saat submit; interpretasi
  jawaban selalu terhadap snapshot versi yang dirujuk submission, bukan versi terkini.

- `form_templates`: id, nama, slug/key unik, deskripsi, status, kategori/tipe bawaan opsional.
- `form_template_versions`: template_id, version int, snapshot field+conditions (jsonb
  tervalidasi aplikasi + CHECK struktur minimal), status draft/published/archived, published_at,
  unique(template_id, version). **Versi published immutable** — perubahan = versi baru.
- `form_fields` (relasional, wajib — milik versi draft): template_version_id, field_key,
  label, type (text/textarea/number/email/phone/dropdown/radio/checkbox/date/address/
  repeater/url/hidden; file/image lihat §9 — belum dapat diterbitkan sebagai field wajib
  upload sampai Phase 2), placeholder, help_text, required, default_value, validation
  (min/max value/length, pattern), options (jsonb), display_order, status aktif.
- `form_conditions`: field sumber, operator (eq/neq/contains/gt/lt/is_empty/is_not_empty),
  nilai pembanding, target field, logika AND/OR (§8 Master).
- `form_submissions`: id, form_template_version_id, product_id nullable, inquiry_id nullable
  (kompatibilitas), context (inquiry pada Phase 1), created_at. (payload ringkas tidak disimpan
  terpisah — jawaban otoritatif ada di `form_answers`.)
- `form_answers`: submission_id, field_key, field_type, value_text/value_number/value_json,
  FK ke submission cascade.
Validasi: struktur field/options/conditions divalidasi di aplikasi admin + CHECK DB minimal;
jawaban divalidasi di server terhadap snapshot versi yang mengunci submisi.

### 4.3 Variasi produk (§9 Master)

- `product_variants`: product_id, nama (mis. “Ukuran”), tipe pilihan (single/multi),
  required, urutan, status.
- `product_variant_options`: variant_id, label, kode, price_delta_amount (nullable),
  is_active, urutan. Stok hanya bila relevan (kolom nullable, tidak ditebak).

### 4.4 Pricing rules & kalkulasi (§10 Master)

- `pricing_rules`: product_id (atau variant/package), model (fixed/quantity/size/variation/
  addon/tiered/subscription/usage/quotation), parameter jsonb tervalidasi aplikasi
  (mis. tiers, satuan), mata uang IDR (D-09), version, is_active, berlaku dari/sampai.
- `price_history`: product_id, snapshot komponen sebelum/salah satu perubahan harga
  (base/rule lama), actor, alasan, timestamps — append-only.
- Kontrak kalkulasi server (`calculate-price`): input hanya ID produk/variasi/paket +
  kuantitas + pilihan add-on; **tidak menerima total dari klien**. Output: rincian komponen
  (base, variasi, kuantitas, add-on, diskon rule, pajak hanya bila aturan pajak dikunci
  pemilik — default tanpa pajak pada MVP mengikuti D-09/keputusan pajak terbuka di
  `PROJECT_BRIEF.md`), total, dan `pricing_version`. Persistensi Phase 1 hanya
  `price_history` (append-only saat aturan berubah); hasil kalkulasi dikembalikan sebagai
  rincian dan **tidak disimpan** — tidak ada tabel kalkulasi/order pada fase ini.
  Mata uang IDR (D-09, terkunci): semua nominal integer rupiah penuh (tanpa sen/desimal);
  pembulatan hanya dapat muncul bila komponen pajak/diskon kelak diaktifkan — cara
  pembulatannya `[KEPUTUSAN PEMILIK: pajak/diskon]` dan tidak ditetapkan di rancangan ini.
  `[KEPUTUSAN PEMILIK: pajak/diskon]` tarif pajak, jenis/ambang diskon, dan apakah harga
  paket selalu dihitung server dari komponen (direkomendasikan: ya, agar konsisten)
  atau boleh harga paket bebas oleh admin — komponennya didukung kalkulator, nilainya belum diaktifkan.

### 4.5 Paket multi-produk (§11 Master)

- `packages`: nama, tipe (product/service/subscription/usage/tiered/custom), harga paket,
  harga normal (dihitung), periode berlaku, batas pembelian nullable, featured, status, version.
- `package_items`: package_id, product_id, qty, wajib/opsional, urutan.
- `package_addons`: package_id, product_id/variant, harga, wajib/opsional.
- `package_versions` atau snapshot jsonb versi: isi paket per versi immutable (mengikuti pola
  template: perubahan = versi baru). Validasi: komponen harus `published`+aktif saat paket
  diterbitkan; hitung ulang di server; snapshot dipakai Phase 2 saat checkout.

### 4.6 Pelanggan & order — **bukan Phase 1**

`customers` (guest, tanpa login — Master §12, selaras D-24) dan keluarga `orders/*`
dirancang pada Phase 2. Phase 1 hanya menyiapkan antarmuka data (template versi, pricing,
form_answers) agar Phase 2 tidak mengubah konfigurasi yang sudah terbit.

### 4.7 Versioning & imutabilitas (ditegaskan oleh review ini)

| Objek | Kapan versi baru | Apa yang dirujuk produk/submisi | Yang tidak boleh berubah |
|---|---|---|---|
| Template produk (`product_template_versions`) | Setiap perubahan bawaan tipe/field-config setelah publish | Produk mengunci `template_id + template_version` | Versi published (immutable) |
| Template form (`form_template_versions` + snapshot) | Setiap perubahan field/kondisi setelah publish | Produk mengunci `form_template_id + form_template_version`; submission mengunci versinya | Snapshot + baris relasional versi published |
| Variasi (`product_variants/options`) | Tidak berversi pada Phase 1: opsi = data produk aktif; perubahan harga opsi ditulis ke `price_history`; jawaban submisi menyimpan label/kode saat dipilih | Produk (langsung) | Jawaban lama tidak ditafsir ulang |
| Pricing rules | Perubahan = baris rule `version` baru dengan `valid_from` baru; rule lama dinonaktifkan (`valid_to`), tidak diedit | Kalkulasi memakai rule aktif saat dihitung; `pricing_version` ikut hasil | Rule yang sudah tidak aktif tidak diedit; `price_history` append-only |
| Paket (`packages` + versions) | Setiap perubahan komponen/harga setelah publish = versi paket baru berisi snapshot komponen | Produk/paket publik merujuk versi terbit terkini; Phase 2 checkout mengunci versi + komponennya | Versi terbit (immutable) |

Aturan perubahan harga (rancangan, bukan nilai bisnis): harga hanya berubah lewat rule versi
baru atau versi paket baru; tidak ada edit diam-diam pada versi terbit. Penerapan harga lama
terhadap transaksi adalah urusan snapshot Phase 2.

## 5. Strategi transisi bertahap (tanpa menghilangkan kompatibilitas)

1. **Seed template dari definisi yang sudah ada.** Field hardcoded saat ini
   (`INQUIRY_FIELDS_BY_FLOW`, builder Ebook/Undangan/Website) diterjemahkan menjadi
   `form_templates` versi 1 per alur/kategori sebagai **data konfigurasi** yang ditinjau
   pemilik — bukan lagi kode. Produk existing menunjuk template+versi; detail jsonb kategori
   (`ebook_details` dst.) tetap tersimpan dan terbaca (tidak di-drop, tidak dinormalisasi ulang diam-diam).
2. **Kompatibilitas inquiry:** `inquiries.message` tetap diisi (ringkasan teks) selama masa
   transisi; `form_submissions/form_answers` ditulis di sampingnya oleh alur submit yang sama.
   Pembaca lama (admin inquiry) tidak berubah perilakunya; tampilan jawaban terstruktur
   ditambah, bukan menggantikan dalam satu langkah.
3. **Dual-run terukur:** produk baru wajib memakai template; produk lama boleh bermigrasi
   per produk (admin memilih versi) dengan pratinjau. Tidak ada migrasi massal diam-diam.
4. **Renderer pelanggan:** form publik membaca konfigurasi versi terbit; bila konfigurasi
   kosong/sistem lama, fallback ke definisi hardcoded saat ini khusus produk lama tersebut.
   Fallback dihapus hanya setelah semua produk aktif bermigrasi (keputusan implementasi
   tercatat, dengan uji regresi per kategori Ebook/Undangan/Website/Aplikasi).
5. **Penghapusan** definisi hardcoded dan kolom teks hanya pada migration terpisah setelah
   data lama terbukti terpetakan, dengan backup/export dan persetujuan eksplisit.

## 6. Rancangan API/Edge Function & batas validasi

| Jalur | Mekanisme | Validasi klien (UX) | Validasi server/RLS (otoritatif) |
|---|---|---|---|
| Baca katalog & konfigurasi terbit | PostgREST + RLS anon (hanya published/aktif) | — | RLS; versi draft tidak terbaca publik |
| Baca template untuk admin | PostgREST + RLS admin | skema form admin | RLS + CHECK + validasi aplikasi (struktur field/options/conditions) |
| Submit inquiry/submission | Edge Function baru/dipertahankan `create-inquiry` (kontrak respons dipertahankan) | required/format dasar | Honeypot, dedupe, rate limit; validasi per-field terhadap versi template (required, tipe, min/max, options sah, kondisi); produk published; paket/variasi milik produk |
| Hitung harga | Edge Function `calculate-price` | pemilihan variasi/kuantitas | Server wajib memeriksa kepemilikan & status sebelum menghitung: variasi milik produk tsb; opsi aktif & milik variasi; add-on milik paket tsb; komponen paket `published`+aktif; kuantitas dalam batas rule; total dari klien diabaikan/ditolak |
| CRUD admin (kategori/produk/template/pricing/paket) | PostgREST + RLS admin | validasi form | RLS `is_admin()` (D-08) `[K3]`; unique slug/kode; FK; versioning immutable |

Tidak ada endpoint order/pembayaran pada Phase 1. Kontrak `API_CONTRACT.md` diperbarui
pada saat implementasi; dokumen ini bukan kontrak yang berlaku.

## 7. Kebijakan akses/RLS — konsisten D-08 `[KEPUTUSAN PEMILIK: K3]`

- **Cabang dasar (D-08 tetap):** satu role aktif `admin`; `anon` hanya baca published;
  semua tabel konfigurasi: tulis hanya admin; `form_submissions/answers` tulis hanya via
  Edge Function service-role, baca hanya admin. `is_operator_or_admin()` tetap disiapkan tidak aktif.
- **Draft & submission (kedua cabang, ditegaskan review):** versi `draft` template/form/
  paket hanya terbaca admin (anon dan non-admin lain tidak pernah membaca draft — termasuk
  via PostgREST langsung); `form_submissions`/`form_answers` tidak memiliki akses anon sama
  sekali (tidak baca, tidak tulis langsung); satu-satunya jalur tulis adalah Edge Function
  service-role setelah validasi server.
- **Cabang RBAC Master §23:** tabel `roles/permissions/role_permissions/staff_roles` +
  policy per modul (view/create/edit/delete/approve/export). Dipilih hanya bila pemilik
  mengaktifkan; skema Phase 1 pada cabang ini menambah tabel-tabel tersebut dan
  `profiles.role` diturunkan/dipetakan — bukan mengganti D-08 diam-diam.
- Demo MSW tetap dipatuhi guard yang ada (panel admin nyata hanya bila Supabase terkonfigurasi).

## 8. Rencana migration berurutan, rollback, seed

Nomor lanjutan dari `0008`; satu perhatian per file; semua `if not exists`/idempoten sebisa
mungkin; **tidak ada destructive change pada migration yang sama dengan penambahan**.

| Urutan usulan | Isi | Bergantung pada |
|---|---|---|
| 0009 | Perluasan taksonomi produk `[K7-Cabang A]` (kolom nullable + CHECK) — dilewati pada Cabang B | Gerbang 0 |
| 0010 | `product_templates` + versions; FK produk ke template/versi (nullable) | 0009 (bila ada) |
| 0011 | `form_templates` + versions + fields + conditions | 0010 |
| 0012 | `form_submissions` + `form_answers` (+ FK kompatibilitas inquiry) | 0011 |
| 0013 | `product_variants` + options | 0002 |
| 0014 | `pricing_rules` + `price_history` | 0013 |
| 0015 | `packages` + items + addons + versions | 0013–0014 |
| 0016 (opsional `[K3]`) | Tabel RBAC | keputusan K3 |

- **Rollback:** pola repo hanya mendukung **forward-fix** — tidak ada rollback/downgrade
  otomatis. Kegagalan diperbaiki dengan migration `000x_fix` baru. Karena itu setiap migration
  Phase 1 bersifat aditif (tambah tabel/kolom nullable/CHECK) dan dapat diterapkan berurutan
  pada project kosong; perubahan destruktif (drop kolom/tabel, penghapusan fallback hardcoded)
  hanya setelah backup/export + persetujuan eksplisit, dalam migration terpisah.
- **Seed:** tidak ada seed produk produksi dari data demo (aturan proyek). Seed Phase 1
  terbatas pada **konfigurasi template versi 1** hasil terjemahan definisi field saat ini —
  ditinjau pemilik sebelum `published`, dan dapat dihapus/diarsipkan tanpa menyentuh produk.
  Katalog produksi tetap diisi admin melalui dashboard.

## 9. Dampak UI admin & form pelanggan

- **Admin baru:** Product Templates, Form Builder (daftar field, kondisi, pratinjau +
  uji required/kondisi, draft→publish), Product Variations, Pricing Management, Package
  Builder. `AdminProductForm` diperluas memilih template/versi + taksonomi `[K7]`;
  seksi detail Ebook/Undangan/Website dipertahankan tampilannya selama transisi (§5) —
  tidak dihapus pada Phase 1 awal.
- **Pelanggan:** renderer form dari konfigurasi versi terbit (field types §8 Master sebatas
  yang Phase 1 sediakan; **field file/image tidak dijanjikan pada Phase 1** — upload nyata
  menunggu storage privat Phase 2. Form Builder boleh menyiapkan definisi field tersebut,
  tetapi versi yang memuat field file/image **wajib** belum dapat diterbitkan sebagai field
  aktif sebelum Phase 2, dan renderer tidak menampilkan input unggah palsu; bila terlanjur
  terkonfigurasi, tampilkan keterangan jujur “unggahan menyusul” tanpa tombol aktif palsu).
  Ringkasan
  produk/paket/harga/estimasi/revisi yang sudah ada pada Ebook/Undangan/Website tetap;
  harga tampil berasal dari kalkulasi server bila jalur Supabase aktif.
- **Tidak ada tombol dekoratif:** setiap aksi admin pada rancangan ini menulis ke tabel
  konfigurasi yang sama yang dibaca publik (diverifikasi e2e saat implementasi).

## 10. Rencana pengujian (baru dijalankan saat implementasi — bukan sekarang)

- **Unit:** kalkulator harga (semua model §10 Master yang diaktifkan), validasi struktur
  field/conditions, normalizer versi template, snapshot paket.
- **RLS/integrasi (project nyata):** anon tidak membaca draft/template draft/submission;
  non-admin ditolak menulis; admin dapat CRUD; eskalasi role ditolak; service-role hanya
  di Edge Function.
- **E2E:** skenario §34 Master yang relevan Phase 1 (kategori 1–5, produk 6–10, form 12–17
  (file upload ditunda Phase 2 dan dinyatakan), pricing 18–23 (snapshot order penuh menunggu
  Phase 2), packages 24–29) + regresi Ebook/Undangan/Website/slug/Aplikasi.
- **Keamanan:** bundle bebas secret (TC-19), input jahat per-field (options di luar daftar,
  kondisi manipulatif, total harga dari klien), rate limit/dedupe submit, tidak ada PII di log.

## 11. Dependensi & urutan kerja

`Gerbang 0 lulus` adalah prasyarat mutlak sebelum migration Phase 1 apa pun (§14).
Urutan: keputusan penghalang `[K7]=A (D-31)` dan `[K4]=A (D-32)` sudah diberikan pemilik
2026-12-11 → 0009–0012 (taksonomi/template/form) →
renderer + validasi server → 0013–0015 (variasi/pricing/paket) → kalkulator + price history →
migrasi produk lama per produk → penghapusan fallback (terpisah, bila disetujui).
`[K3]` hanya menghalangi finalisasi RLS/migration opsional 0016 — fondasi Phase 1 dapat
berjalan di cabang dasar D-08 sambil menunggu, bila pemilik menerima konsekuensi pengerjaan
ulang policy bila RBAC kelak dipilih. `[K1]` dan `[K5]` **tidak menghalangi Phase 1** sama
sekali; keduanya wajib diputuskan sebelum rancangan skema Phase 2 dimulai.

## 12. Keputusan terbuka dan dampak skemanya

- **`[KEPUTUSAN PEMILIK: K1]` Pembayaran: lunas penuh D-27 vs DP Master §17.**
  **Tidak menghalangi Phase 1** — cukup diselesaikan sebelum Phase 2. Dampak Phase 1: tidak ada tabel pembayaran pada fase ini; bila DP dipilih, rancangan
  Phase 2 wajib supersede D-27 dan menambah status `partially_paid`/sisa tagihan. Tanpa
  jawaban: asumsikan D-27 tetap untuk Phase 2, tanpa mengimplementasikan keduanya sekarang.
- **`[KEPUTUSAN PEMILIK: K3]` RBAC: Admin-only D-08 vs 10 role Master §23. — DIPUTUSKAN 2026-12-11: tetap D-08 (penegasan, bukan keputusan RBAC baru; tercatat di riwayat `DECISION_LOG.md`).**
  Cabang dasar D-08 berlaku; migration opsional 0016 tidak dibangun. RBAC hanya bila pemilik meminta proposal baru secara eksplisit.
  Dampak skema: cabang dasar = tanpa tabel baru; cabang RBAC = +`roles/permissions/
  role_permissions/staff_roles` (migration opsional 0016) dan policy per modul.
- **`[KEPUTUSAN PEMILIK: K4]` Transisi form: template bawaan + migrasi bertahap vs ganti langsung. — DIPUTUSKAN 2026-12-11: A (bertahap), D-32 LOCKED.**
  Dampak skema sama (0011–0012), berbeda pada seed & penghapusan fallback: bertahap
  mempertahankan definisi hardcoded sebagai fallback produk lama; ganti langsung menghapusnya
  hanya bila semua produk aktif sudah memakai template terbit.
- **`[KEPUTUSAN PEMILIK: K5]` Status: dimensi terpisah D-28 vs status tunggal Master §13.**
  **Tidak menghalangi Phase 1** — cukup diselesaikan sebelum Phase 2.
  Dampak Phase 1: nihil (tidak ada tabel order); dampak Phase 2–3 besar — pemetaan wajib
  diputuskan sebelum skema order dirancang.
- **`[KEPUTUSAN PEMILIK: K7]` Taksonomi produk: perluasan eksplisit vs minimal. — DIPUTUSKAN 2026-12-11: A (perluas sekarang), D-31 LOCKED.**
  Dampak skema: Cabang A = migration 0009 (kolom `product_type` diperluas, `sales_model`,
  `fulfillment_type`, `sku`, template FK); Cabang B = tanpa 0009, `orderFlow` turunan
  dipertahankan dan utang migrasi dicatat.

Catatan non-penghalang Phase 1 berdasarkan audit: K2 (kategori sebagai data — seed adalah
keputusan data saat Gerbang 0, bukan skema) dan K6 (gateway future D-06 — adapter Phase 2
setelah manual bekerja).

## 13. Pemeriksaan konsistensi rancangan

- **D-29:** arsitektur tetap Supabase tunggal; tidak ada backend/database kedua yang
  diusulkan (`drizzle-*` tak terpakai dicatat untuk dibersihkan, bukan dipakai).
- **D-08:** cabang dasar §7 mempertahankan Admin-only; jalur RBAC hanya sebagai cabang
  berkeputusan. Demo guard tidak berubah.
- **D-27:** tidak ada DP, milestone, atau status lunas otomatis dalam rancangan; kalkulator
  hanya menghitung, tidak melunaskan. `[K1]` dijaga sebagai keputusan terbuka.
- **D-28:** tidak ada status order pada Phase 1; tidak ada status tunggal yang diam-diam
  menggantikan dimensi terpisah. `[K5]` terbuka.
- **Setup doc:** urutan migration, rollback forward-fix, larangan seed demo, dan TC yang
  dirujuk selaras dengan `SUPABASE_SETUP_AND_VERIFICATION.md` (versi working tree saat ini,
  termasuk koreksi `0001–0008`). Gerbang 0 tetap prasyarat sebelum migration Phase 1 apa pun.

## Asumsi dan risiko utama

- Gerbang 0 diasumsikan dapat diselesaikan pemilik (akun/project/kredensial lokal);
  tanpa itu seluruh verifikasi nyata tertunda dan demo tetap satu-satunya jalur aktif.
- Terjemahan field hardcoded → template berisiko mengubah UX bila pilihan field/order
  berbeda; mitigasi: seed ditinjau pemilik + uji regresi per kategori sebelum publishing.
- JSONB snapshot versi menuntut validasi aplikasi yang disiplin; CHECK DB hanya struktur minimal.
- Harga server-side menuntut keputusan pajak/diskon yang belum dikunci pemilik
  (`PROJECT_BRIEF.md`) — kalkulator Phase 1 mendukung komponennya tanpa mengaktifkan pajak
  secara diam-diam.
- Volume pekerjaan Phase 1 besar; memecahnya per migration/UI di atas menjaga setiap
  langkah tetap dapat diuji dan diperbaiki dengan forward-fix (tanpa rollback otomatis).

## 14. Ringkasan review teknis (ditambahkan saat review dokumentasi)

**Temuan yang sudah diperbaiki dalam dokumen ini:**
1. Sumber kebenaran form ditetapkan: relasional saat draft, snapshot JSONB beku saat publish
   sebagai sumber kebenaran runtime; snapshot hanya ditulis aksi publish (§4.2).
2. Versioning/imutabilitas ditegaskan per objek: template produk/form/paket immutable setelah
   terbit; variasi tidak berversi (harga via `price_history`); pricing rules versi baru +
   nonaktifkan lama (§4.7).
3. Penyebutan “dummy order-uji” dihapus: Phase 1 tidak mempunyai order sama sekali — kalkulator
   return-only, persistensi hanya `price_history` (§1, §4.4).
4. RLS ditegaskan untuk draft (admin saja) dan submission (tanpa akses anon; tulis hanya
   Edge Function); kalkulator wajib memeriksa kepemilikan variasi/opsi/add-on/komponen (§6–§7).
5. Asumsi nilai bisnis ditandai eksplisit: IDR integer (D-09 terkunci); pajak, diskon, dan
   pembulatan `[KEPUTUSAN PEMILIK: pajak/diskon]` — tidak ditetapkan di sini (§4.4).
6. Field file/image tidak dijanjikan Phase 1; versi berfield upload tidak diterbitkan aktif
   sebelum storage Phase 2 (§4.2, §9).
7. Migration ditegaskan aditif berurutan dengan forward-fix saja — tanpa klaim rollback otomatis (§1, §8).
8. Klasifikasi penghalang diperjelas per keputusan (§11–§12).

**Keputusan pemilik yang benar-benar menghalangi Phase 1:** K7, K4 — **keduanya sudah dijawab
pemilik 2026-12-11: K7=A, K4=A.** **Menghalangi sebagian** (finalisasi RLS): K3 — **sudah dijawab:
tetap D-08 Admin-only** (cabang dasar berlaku; 0016 tidak dibangun). **Cukup sebelum Phase 2:**
K1, K5, plus `[pajak/diskon]`.

**Prasyarat Gerbang 0 yang masih belum terpenuhi:** project Supabase nyata belum dibuat/di-link,
`.env` lokal belum terisi, migration `0001–0008` belum diterapkan, Edge Function `create-inquiry`
belum deploy, RLS TC-15..TC-19 belum teruji terhadap DB nyata, katalog `published` + admin pertama
belum ada. Selama itu belum selesai: **tidak ada migration Phase 1 yang diterapkan, Phase 1 tidak
dimulai**, dan jalur aktif tetap demo MSW.
