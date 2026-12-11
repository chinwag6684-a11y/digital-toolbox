# UI Blueprint — Digital Toolbox MVP (Phase 3)

**Status:** Final untuk fondasi inquiry-first yang sudah dibangun (D-05 kini SUPERSEDED sebagai keputusan scope; scope transaksional D-22 disetujui namun belum diimplementasikan — halaman order/pembayaran/fulfillment belum ada dan tidak boleh diklaim dari dokumen ini). Baseline struktur dipertahankan; rincian halaman, komponen, dan state diselaraskan dengan audit Phase 1 (`AUDIT_REPORT.md` §5), `API_CONTRACT.md`, dan standar UI/UX Bagian G Master Prompt.
**Prinsip yang tidak berubah:** desain existing yang layak dipertahankan; halaman selesai hanya bila loading/empty/error/success-state hidup; tidak ada tombol/menu placeholder; tidak ada klaim yang belum terbukti.

## 1. Sitemap

```
Publik
├── /                          Beranda (hero, kategori, produk unggulan, tentang, kontak+inquiry umum)
├── /katalog                   Daftar produk published + pencarian + filter kategori/sektor
├── /kategori/:slug            Katalog terfilter satu kategori
├── /produk/:slug              Detail produk + paket/harga + form inquiry (produk terpilih)
└── (404)                      Halaman tidak ditemukan

Admin (wajib login Supabase Auth + role admin/operator per SECURITY_MATRIX)
├── /admin/login               Masuk admin
├── /admin                     Dashboard ringkasan
├── /admin/produk              Daftar produk (+ pencarian, filter status) → tambah/edit
├── /admin/kategori            Kelola kategori + urutan tampil
├── /admin/inquiry             Daftar permintaan (filter status) → detail & tindak lanjut
└── /admin/pengaturan          Identitas platform (non-secret) — prioritas P1, terpisah dari gate MVP inti
```

URL produk/kategori memakai **slug** (bukan id demo saat ini) mengikuti `DATABASE_SPECIFICATION.md`; perubahan route dari prototipe demo (`/produk/:id`) adalah pekerjaan implementasi Fase 2.

## 2. Navigasi publik

- Header: logo → Beranda; tautan Beranda, Kategori (menu daftar kategori aktif), Katalog, Tentang; CTA "Minta Konsultasi" menuju form inquiry (di detail produk atau seksi Kontak beranda).
- Tidak ada tombol Masuk/Daftar pelanggan pada MVP (akun customer menunggu D-08) — **tombol nonaktif sekarang dihapus**, bukan dipertahankan sebagai placeholder.
- Footer: hanya tautan yang halamannya nyata (katalog per kategori, Tentang, Kontak). Tautan hukum (Privasi/Syarat) dibuat hanya bila halamannya ditulis; sampai saat itu tidak ditampilkan.
- Breadcrumb: Beranda / Katalog / Kategori / Nama Produk pada detail.

## 3. Navigasi admin

Topbar existing dipertahankan untuk MVP (sidebar ditunda sampai modul admin bertambah): Dashboard, Produk, Kategori, Permintaan, (Pengaturan bila P1 dibangun), Beranda, chip pengguna login, tombol Keluar. Item navigasi yang modulnya belum dibangun **tidak ditampilkan**.

## 4. Halaman dan tujuan

| Halaman | Tujuan | Data | State wajib |
|---|---|---|---|
| Beranda | Proposisi nilai, kategori, produk unggulan (`featured`), cara kerja singkat, kontak/inquiry umum | Kategori aktif + produk published | Loading skeleton, empty (belum ada produk unggulan), error + coba lagi |
| Katalog / Kategori | Menemukan produk berdasarkan kategori/sektor + pencarian teks | Produk published | Loading, empty per kategori/pencarian ("Tidak ditemukan — coba kata kunci lain"), error |
| Detail produk | Manfaat, fitur, paket/harga atau label "Konsultasi harga", alur layanan, CTA inquiry | Satu produk published by slug + paket aktif | Loading, tidak ditemukan (404 ramah), error; form inquiry: validation error, submitting/disabled, sukses + reference code |
| Login admin | Masuk terproteksi | Supabase Auth | Error kredensial bahasa Indonesia, disabled saat memproses |
| Dashboard admin | Ringkasan operasional: inquiry baru, pipeline status, produk published/draft | Agregasi admin (query terpisah, bukan PII publik) | Loading, error |
| Produk admin | Daftar + pencarian + filter status; buat/edit/arsip produk dan paket | CRUD admin | Loading, empty sesuai filter, error simpan per field, konfirmasi arsip (modal) |
| Kategori admin | CRUD kategori + urutan tampil | CRUD admin | Loading, error, validasi slug unik |
| Permintaan admin | Daftar filter status; detail; ubah status; tugaskan; catatan; riwayat event | Inquiry + events | Loading, empty ("Belum ada permintaan baru"), error, sukses tersimpan (toast) |
| Pengaturan (P1) | Identitas platform non-secret | Tabel pengaturan bila disetujui pada Phase 4 | — |

## 5. Form inquiry (publik)

Field: produk terpilih (terisi dari detail, dapat diubah ke "Umum"), paket (opsional, hanya milik produk terpilih), Nama Lengkap*, Nama Bisnis, Email*, Nomor HP/WhatsApp, Kebutuhan* (pesan). Tanpa unggahan berkas pada MVP.

Validasi (client untuk UX **dan** server di Edge Function sebagai sumber kebenaran; pesan berbahasa Indonesia, menjelaskan cara memperbaiki):

| Kondisi | Pesan |
|---|---|
| Nama kosong | "Nama lengkap wajib diisi." |
| Email kosong/format salah | "Alamat email wajib diisi." / "Format email belum benar. Contoh: nama@bisnis.id." |
| Kebutuhan terlalu pendek | "Ceritakan kebutuhan Anda minimal 10 karakter agar kami bisa membantu tepat." |
| Terlalu panjang | "Pesan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya." |
| Submit sukses | "Terima kasih! Permintaan Anda terkirim dengan nomor referensi **INQ-…**. Tim kami akan menghubungi Anda." |
| Rate limit / duplikat | "Anda baru saja mengirim permintaan yang sama. Nomor referensi Anda: INQ-…." / "Terlalu banyak percobaan. Coba lagi sebentar lagi." |

Setiap field menampilkan error di bawah field (`aria-describedby`), ringkasan error tidak hanya mengandalkan warna. Setelah sukses form menampilkan reference code dan tombol submit nonaktif; menutup halaman tidak menghilangkan data yang sudah tersimpan di server.

## 6. Komponen bersama

| Komponen | Status |
|---|---|
| Header, Footer, Breadcrumb, ProductCard, CategoryFilter, ProductGrid, detail tabs | Ada (prototipe) — dipertahankan, disambung ke data Supabase |
| Form field + validasi, StatusBadge, ConfirmationDialog (arsip/hapus), Toast, Pagination admin, Table/daftar admin dengan pencarian | Sebagian ada (admin demo), sisanya dibangun pada Fase 2 |
| Loading skeleton | Komponen ada; wajib dipakai di semua halaman data (kini hanya admin demo yang memakai pola loading/error) |
| Search & filter katalog | Ada lokal; pada implementasi memakai hasil query server |

Setiap tombol dan kontrol wajib memiliki fungsi nyata. Tombol tidak aktif hanya bila memang tidak dapat dilakukan saat itu (submit sedang berjalan, produk demo masa prototipe) dan disertai alasan yang terbaca pengguna.

## 7. Aturan UI dan responsivitas

- Mobile-first; breakpoint existing dipertahankan (1024/768/640/420/390). Tidak boleh ada horizontal overflow, tombol terpotong, menu sulit diakses, atau form sulit di HP.
- Bahasa Indonesia, kalimat pendek, istilah bisnis familiar; Rupiah (`Rp`) dan tanggal format Indonesia.
- Visual hierarchy jelas; whitespace proporsional; hindari teks kecil dan halaman padat; satu warna aksen dominan mengikuti identitas existing.
- Ikon: emoji prototipe diganti ikon konsisten (set ikon tunggal) pada pengerjaan UI Fase 2 — bukan migrasi desain menyeluruh.

## 8. Aksesibilitas (wajib rilis)

- Fokus keyboard **terlihat jelas** pada semua elemen interaktif (`:focus-visible` global) — memperbaiki gap audit U-1.
- Label form terhubung (`htmlFor`), error terhubung `aria-describedby`, status memakai teks + ikon (bukan warna saja), target sentuh minimum 44px, navigasi tab sesuai urutan baca, konfirmasi untuk tindakan penting (arsip, perubahan status massal).
- Kontras teks utama terhadap latar mencapai WCAG AA untuk teks normal pada tema terang existing.

## 9. Koreksi konten dari audit

- Hapus klaim belum terbukti dari beranda (badge "Terpercaya", janji pelacakan pembayaran/unduhan) sampai fitur terkait benar-benar ada.
- Semua produk contoh bertanda DEMO hanya pada prototipe; data produksi dari database tidak membawa penanda demo.
- Perbaikan bug pencarian hero (kata kunci diteruskan ke katalog) termasuk dalam acceptance Fase 2.
