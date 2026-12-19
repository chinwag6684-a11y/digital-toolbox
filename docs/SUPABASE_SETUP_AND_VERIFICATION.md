# Supabase Setup & Verification — Digital Toolbox

Dokumen ini adalah prosedur operasional untuk menerapkan `supabase/migrations/0001–0008`, men-deploy Edge Function `create-inquiry`, dan menjalankan verifikasi keamanan **TC-15..TC-19** pada project Supabase nyata. Semua langkah di bawah belum dijalankan pada repo ini karena project belum ter-link dan `.env` belum terisi.

> Jangan menempelkan service role key, password database, atau anon key mentah ke chat/commit. Simpan hanya di secret manager/Supabase Dashboard dan `.env` lokal yang di-ignore.

## 1. Prasyarat

- Akun pemilik project Supabase dan project `digital-toolbox` (dev/staging).
- Supabase CLI (repo memakai `npx supabase`; versi yang terpasang saat audit: 3.6.0).
- Akses ke Supabase Dashboard untuk membuat user admin pertama.
- `.env` lokal berisi:
  ```env
  VITE_SUPABASE_URL=https://<project-ref>.supabase.co
  VITE_SUPABASE_ANON_KEY=<anon/publishable-key>
  ```
  `.env` tidak boleh di-commit. `.env.example` hanya berisi nama variabel.

## 2. Terapkan migration

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Yang diharapkan setelah `db push`:

- Tabel: `profiles`, `categories`, `products`, `product_plans`, `inquiries`, `inquiry_events`.
- RLS aktif pada keenam tabel.
- Kolom jsonb detail kategori pada `products` dari `0006_ebook_details.sql`, `0007_undangan_desain_details.sql`, `0008_website_details.sql` beserta CHECK bentuknya (nullable; hanya diisi produk kategori terkait oleh aplikasi).
- Trigger `set_products_published_at` mengisi `published_at` saat status menjadi `published`.
- RPC `admin_update_inquiry` (migration `0005_inquiry_workflow.sql`) tersedia untuk workflow inquiry admin.
- Tidak ada seed produk produksi (sesuai `DATABASE_SPECIFICATION.md` §8). Sampai kategori/produk `published` diisi (§5), etalase Supabase akan kosong — perilaku benar, bukan bug.

Verifikasi cepat di SQL Editor:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

select policyname, tablename, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

## 3. Buat admin pertama

1. Supabase Dashboard → Authentication → Users → **Add user** (email + password).
2. Trigger `on_auth_user_created` membuat baris `profiles` dengan role `customer`.
3. Angkat role secara terkontrol di SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = '<email-admin>');
```

Tidak ada halaman register publik; `enable_signup = false` pada `supabase/config.toml`.

## 4. Deploy Edge Function

```bash
npx supabase functions deploy create-inquiry --project-ref <project-ref>
npx supabase secrets set ALLOWED_ORIGINS="http://localhost:5174,https://<domain-staging>" --project-ref <project-ref>
```

Catatan:

- `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` disediakan runtime Supabase; jangan diset manual di frontend.
- `ALLOWED_ORIGINS` wajib diisi untuk staging/production. Tanpa secret ini fungsi hanya mengizinkan origin localhost (fallback pengembangan).
- Deploy ulang setiap ada perubahan `supabase/functions/create-inquiry/index.ts`.

## 5. Data uji minimal (dev)

Katalog produksi tidak memakai data demo. Untuk pengujian, buat satu kategori, satu produk published, dan satu paket `custom_quote` melalui admin/CRUD atau SQL terkontrol:

```sql
insert into public.categories (name, slug, sort_order)
values ('Analisis & Strategi', 'analisis-strategi', 10)
on conflict (slug) do nothing;

insert into public.products
  (category_id, name, slug, short_description, description, product_type, status, featured)
values (
  (select id from public.categories where slug = 'analisis-strategi'),
  'Audit Digital Uji',
  'audit-digital-uji',
  'Produk uji untuk verifikasi katalog.',
  'Deskripsi produk uji.',
  'service',
  'published',
  true
)
on conflict (slug) do nothing;

insert into public.product_plans (product_id, name, billing_type, price_amount, features)
values (
  (select id from public.products where slug = 'audit-digital-uji'),
  'Kustom',
  'custom_quote',
  null,
  '["Laporan audit", "Sesi konsultasi"]'::jsonb
);
```

Hapus data uji sebelum staging/production bila tidak diperlukan.

## 6. Verifikasi RLS & acceptance (TC-15..TC-19)

Gunakan anon key **hanya** untuk request publik. Ganti `<SUPABASE_URL>` dan `<ANON_KEY>` dari dashboard.

### TC-17 — anon tidak boleh membaca data non-publik

```bash
# Produk draft/archived: harus mengembalikan array kosong [] (bukan 401).
curl -s "<SUPABASE_URL>/rest/v1/products?status=eq.draft&select=id,name" \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>"

# Inquiry: harus array kosong [] karena tidak ada policy SELECT untuk anon.
curl -s "<SUPABASE_URL>/rest/v1/inquiries?select=id,email" \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>"

# Kategori nonaktif tidak boleh terlihat.
# (buat kategori is_active=false lebih dulu di dev)

# Paket dari produk draft tidak boleh terlihat.
```

Ekspektasi: tidak ada baris PII/draft yang keluar. Status HTTP boleh 200 dengan `[]`; yang penting data tidak terekspos.

### TC-15/TC-16 — login admin & guard rute

- Login `/admin/login` harus memakai Supabase Auth (jalur auth Supabase sudah terimplementasi di kode — IMP-07; verifikasi ini menunggu project nyata dari §1–§4).
- Akses `/admin` dan `/admin/produk` tanpa sesi harus redirect ke login.
- User non-admin yang login harus ditolak dari area admin (UI) dan RLS tetap menolak query data admin.

### TC-18 — eskalasi role sendiri ditolak

Buat user non-admin, login, lalu coba ubah role sendiri lewat PostgREST:

```bash
curl -s -X PATCH "<SUPABASE_URL>/rest/v1/profiles?id=eq.<USER_ID>" \
  -H "apikey: <ANON_KEY>" \
  -H "Authorization: Bearer <USER_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"role":"admin"}'
```

Ekspektasi: error `42501` (“Perubahan role/created_at hanya oleh admin”) dan role tidak berubah. `USER_ACCESS_TOKEN` diperoleh dari sesi Supabase Auth user tersebut; jangan memakai service role.

### TC-19 — bundle produksi bebas kredensial demo/secret

```bash
npm run build
rg -n "admin@demo|admin-demo|demo-session|SUPABASE_SERVICE_ROLE_KEY" dist/
```

Ekspektasi: tidak ada hasil. Hanya anon/publishable key yang boleh ada di bundle.

## 7. Verifikasi Edge Function `create-inquiry`

Payload valid:

```bash
curl -s -X POST "<SUPABASE_URL>/functions/v1/create-inquiry" \
  -H "apikey: <ANON_KEY>" \
  -H "Authorization: Bearer <ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "product_id": "<PRODUCT_UUID>",
    "contact_name": "Uji Verifikasi",
    "email": "uji@contoh.id",
    "message": "Saya ingin konsultasi kebutuhan audit digital untuk usaha saya.",
    "website": ""
  }'
```

Ekspektasi: `201` + `reference_code` berformat `INQ-YYYYMMDD-XXXXXX`.

Uji negatif:

- `website` terisi → `201` generik tanpa menyimpan baris.
- Email salah / pesan < 10 karakter → `400 VALIDATION_ERROR` + `fields`.
- Produk draft/tidak ada → `400` pada `product_id`.
- Submit identik (email + produk + pesan) dalam 5 menit → `200` dengan `deduplicated: true`.
- Lebih dari 5 inquiry per email dalam 1 jam → `429 RATE_LIMITED`.

Batasan yang diketahui: rate limit saat ini **per email**, belum per IP; deduplikasi memakai konten (email + produk + pesan) karena skema belum menyimpan `idempotency_key`. Perkuat dengan tabel/store rate-limit khusus bila trafik nyata menuntut; jangan mengubah kontrak respons tanpa memperbarui `API_CONTRACT.md`.

## 8. Setelah verifikasi

- **Preflight lokal 2026-12-11 (hasil aktual, Gerbang 0 BELUM lulus):** CLI Supabase tersedia via `npx` (3.6.0); migration `0001–0008` dan Edge Function `create-inquiry` ada di repo; `supabase/config.toml` selaras (`project_id=digital-toolbox`, PG15, `enable_signup=false`, site_url `5174`). **Belum tersedia:** file `.env` lokal (hanya `.env.example`), link project (`supabase/.temp/project-ref` tidak ada), dan login CLI (`projects list` → `AccessTokenRequiredError`). Tidak ada migration/deploy/uji yang dijalankan pada preflight ini. Langkah pemilik berikutnya: §1–§2 dokumen ini (buat/link project, isi `.env` lokal sendiri), lalu persetujuan eksplisit sebelum `db push`/deploy oleh agen.
- **Verifikasi ulang 2026-12-11 (pemilik menyatakan project dibuat + CLI login/link + `.env` terisi): TIDAK TERBUKTI di mesin/repo ini** — `.env` tetap tidak ada, marker `supabase/.temp/project-ref` tetap tidak ada, dan `npx supabase projects list` tetap `AccessTokenRequiredError`. Kemungkinan setup dilakukan di mesin/salinan lain. Gerbang 0 berhenti di langkah verifikasi ini; tidak ada `db push`, admin, deploy, atau pengujian yang dijalankan. Tindakan pemilik: lakukan §1–§2 pada salinan repo ini (atau arahkan agen ke salinan yang benar), lalu minta verifikasi ulang.
- **Preflight ulang 2026-12-12 (pemilik menyatakan setup selesai pada salinan `digital-toolbox` ini): TETAP TIDAK TERBUKTI** — folder kerja terkonfirmasi salinan yang benar, tetapi `.env` tidak ada, marker `supabase/.temp/project-ref` tidak ada, dan login CLI tetap `AccessTokenRequiredError`. Berhenti pada preflight; tidak ada tindakan Supabase yang dijalankan.
- **Persiapan lokal Phase 1 (2026-12-12, tanpa akses project):** migration `0009_product_taxonomy.sql` (D-31), `0010_product_templates.sql`, `0011_form_templates.sql`, `0012_form_submissions.sql`, `0013_product_variants.sql`, `0014_packages.sql`, `0015_pricing_rules.sql` ditulis dan ADITIF terhadap `0001–0008` (belum diterapkan ke project mana pun; 0016/RBAC sengaja tidak dibuat — D-08). Kode lokal: tipe taksonomi + mapping katalog, kalkulator harga server-side (`src/lib/pricing/pricing.ts`), template form dual-run D-32 (`src/lib/forms/formTemplates.ts` + MSW demo + halaman admin “Template & Harga”), validasi jawaban pada submit demo. Verifikasi lokal aktual: `npm run lint` bersih, `npm run test` 8 file/54 test lulus, `npm run build` lulus. **Gerbang 0 tetap BELUM lulus:** project-link/`.env` tidak terbukti di sesi agen, `db push` 0001–0015 belum dijalankan (menunggu bukti link + persetujuan eksplisit satu kali), admin pertama/`create-inquiry`/TC-15..TC-19 belum dijalankan terhadap project nyata. Phase 2–5 belum diimplementasikan (menunggu Gerbang 0 nyata).
- Catat hasil aktual (lulus/gagal per TC) di `TEST_RESULTS.md`.
- Perbarui status IMP-03/IMP-05/IMP-07/IMP-08/IMP-09/IMP-11 di `docs/BACKLOG.md`.
- Jalur kode IMP-07 (auth Supabase), IMP-08 (CRUD produk/kategori), dan IMP-09 (workflow inquiry) sudah terimplementasi dan teruji dalam mode demo; yang tersisa adalah verifikasi jalur yang sama terhadap project nyata (§2–§7), lalu IMP-11 staging.
