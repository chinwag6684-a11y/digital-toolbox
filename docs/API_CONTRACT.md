# API & Integration Contract

**Status:** Baseline. Supabase client/API digunakan sesuai kebutuhan; Edge Functions untuk proses server-side.

## 1. Prinsip
- Tentukan satu pola akses data per modul; jangan mencampur query langsung dan business logic tanpa batas.
- Validasi input di server untuk aksi yang mengubah data atau memerlukan otorisasi.
- Gunakan response/error yang konsisten.
- Aksi create/order/inquiry harus aman terhadap pengiriman ganda bila risiko duplikasi ada.
- Jangan mengekspos secret atau stack trace.

## 2. Operasi MVP
| Operasi | Akses | Catatan |
|---|---|---|
| List published products | Publik | Hanya field publik |
| Product detail by slug | Publik | Hanya produk published |
| List active categories | Publik | Field publik |
| Create inquiry | Publik terbatas | Rate limit/anti-spam dan validasi server |
| Admin CRUD products | Admin | Auth + role check + RLS |
| Admin CRUD categories | Admin | Auth + role check + RLS |
| Admin list/update inquiries | Admin/operator | RLS + audit event |

## 3. Konvensi
- Gunakan UUID sebagai ID.
- Gunakan ISO 8601 untuk timestamp.
- Jangan menerima `role`, `owner_id`, `price_total`, atau status sensitif dari client tanpa verifikasi server.
- Untuk error validasi, kembalikan kode stabil dan pesan yang aman.
- Untuk operasi yang dapat diulang, gunakan idempotency key atau constraint unik bila diperlukan.

## 4. Integrasi eksternal
Pembayaran, email, WhatsApp, analytics, dan AI belum diaktifkan secara default. Sebelum integrasi:
1. Tentukan use case dan pemilik data.
2. Periksa ToS, biaya, dan batas pemakaian.
3. Simpan secret di server.
4. Buat timeout, retry terbatas, logging tanpa PII berlebih.
5. Sediakan fallback manual.
