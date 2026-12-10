# UI Blueprint — Digital Toolbox MVP

## 1. Website publik
- Beranda: proposisi nilai, kategori/industri, produk unggulan, CTA.
- Katalog: pencarian, filter kategori/industri, sort sederhana.
- Detail produk: ringkasan, manfaat, fitur, paket/harga, FAQ, CTA.
- Tentang/kontak: informasi perusahaan dan kanal kontak.
- Form permintaan: produk/paket, nama, perusahaan, email, nomor kontak opsional, kebutuhan.

## 2. Admin panel
- Dashboard ringkas: jumlah produk aktif, permintaan baru, status pipeline.
- Produk: list, pencarian, filter status, create/edit/archive.
- Kategori: CRUD dan urutan tampilan.
- Permintaan: detail, status, assignment, catatan, riwayat perubahan.
- Pengaturan dasar: identitas platform dan konfigurasi non-secret.

## 3. Komponen bersama
Header, footer, breadcrumb, product card, category card, form field, table, pagination, status badge, confirmation dialog, toast, loading skeleton, empty state, error state.

## 4. State wajib
Setiap halaman data harus memiliki:
- Loading
- Empty
- Error
- Success
- Unauthorized/forbidden bila relevan
- Validation error untuk form

## 5. Aturan UI
- Mobile-first dan aksesibel.
- CTA konsisten dan jelas.
- Jangan menampilkan harga atau klaim yang belum disetujui.
- Bedakan `custom_quote` dari harga nol.
- Form memberi konfirmasi dan reference code setelah berhasil.
- Admin tidak boleh melihat secret.
- Jangan membuat menu placeholder seolah-olah fitur sudah aktif.
