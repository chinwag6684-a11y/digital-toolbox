# Business Requirements & Software Requirements

**Status:** Difinalisasi pada Phase 2 (2026-12-11). Kebutuhan di bawah tidak berubah; §6 mencatat status implementasi hasil audit agar tidak ada kebutuhan yang diklaim selesai padahal baru demo.

## 1. Kebutuhan bisnis
| ID | Kebutuhan | Prioritas |
|---|---|---|
| BR-01 | Pengunjung dapat menemukan produk berdasarkan kategori/sektor | P0 |
| BR-02 | Pengunjung dapat melihat detail dan paket produk | P0 |
| BR-03 | Pengunjung dapat mengirim permintaan demo/konsultasi/pemesanan | P0 |
| BR-04 | Admin dapat mengelola produk dan kategori | P0 |
| BR-05 | Admin dapat melihat dan memperbarui status permintaan | P0 |
| BR-06 | Pelanggan dapat melihat riwayat permintaan melalui akun | P1 |
| BR-07 | Sistem mendukung pembayaran online | P2, setelah model bisnis diputuskan |
| BR-08 | Sistem mendukung langganan dan perpanjangan otomatis | P2/P3 |

## 2. Kebutuhan fungsional
- FR-01: daftar produk aktif dapat ditampilkan kepada publik.
- FR-02: produk dapat difilter berdasarkan kategori/sektor dan status publikasi.
- FR-03: detail produk menampilkan manfaat, fitur, paket, harga atau label konsultasi.
- FR-04: form permintaan memvalidasi field wajib dan format kontak.
- FR-05: permintaan tersimpan di database dan memiliki nomor referensi.
- FR-06: admin dapat membuat, membaca, mengubah, mengarsipkan produk.
- FR-07: admin dapat mengelola kategori.
- FR-08: admin dapat melihat, menugaskan, memberi catatan, dan mengubah status permintaan.
- FR-09: sistem membatasi akses admin melalui autentikasi dan otorisasi server/database.
- FR-10: aksi penting dicatat dalam audit log jika berdampak pada data pelanggan/transaksi.

## 3. Kebutuhan nonfungsional
- NFR-01: desain responsif untuk ponsel, tablet, dan desktop.
- NFR-02: validasi dilakukan di client dan server.
- NFR-03: data penting tidak hanya disimpan di localStorage.
- NFR-04: secret tidak pernah berada di source code frontend atau repository.
- NFR-05: database menggunakan akses least-privilege dan aturan row-level security.
- NFR-06: halaman publik memiliki metadata dasar SEO.
- NFR-07: error ditampilkan dengan pesan yang aman dan dapat ditindaklanjuti.
- NFR-08: seluruh waktu disimpan konsisten (rekomendasi UTC) dan ditampilkan sesuai zona waktu pengguna/operasi.
- NFR-09: harga dan nilai uang memakai tipe decimal/numeric, bukan floating point untuk perhitungan bisnis.
- NFR-10: tersedia prosedur backup/export dan pemulihan sesuai kemampuan layanan yang dipilih.

## 4. Aturan status permintaan awal
`new → contacted → qualified → proposal_sent → won/lost`
Status dapat disederhanakan setelah alur penjualan dikonfirmasi. Perubahan status harus menyimpan waktu dan pelaku perubahan.

## 5. Kriteria penerimaan MVP
- Pengunjung dapat membuka katalog dan detail produk.
- Form permintaan mengirim data ke backend/database.
- Admin yang sah dapat login dan mengelola katalog.
- Admin dapat menemukan permintaan dan mengubah statusnya.
- Pengguna tanpa hak admin tidak dapat mengakses data admin.
- Data tetap tersedia setelah refresh/perangkat berbeda.
- Uji mobile, validasi, akses, dan error dasar lulus.

## 6. Status implementasi hasil audit (2026-12-11)

Legenda: **Demo** = berfungsi lokal sebagai prototipe berlabel DEMO, bukan memenuhi kriteria produksi. **Belum** = belum terimplementasi.

| ID | Status | Catatan bukti |
|---|---|---|
| BR-01 | Demo | Katalog + filter kategori berfungsi dari data statis demo |
| BR-02 | Demo | Detail produk + paket/harga tampil dari data demo; harga belum dari database |
| BR-03 | Belum | Tidak ada form permintaan demo/konsultasi/pemesanan di katalog/detail |
| BR-04 | Demo parsial | Admin demo hanya toggle aktif/nonaktif; CRUD penuh belum ada |
| BR-05 | Belum | Tidak ada halaman admin inquiry |
| BR-06 | Belum | Akun pelanggan tidak ada (tombol Masuk/Daftar nonaktif) |
| BR-07 | Belum (P2) | Payment gateway sesuai D-06 — bukan scope sekarang; pembayaran aktif yang disetujui adalah transfer manual penuh (D-27), belum diimplementasikan |
| BR-08 | Belum (P2/P3) | Di luar scope sekarang |
| FR-01 | Demo | Produk aktif tampil dari data lokal, bukan query database |
| FR-02 | Demo | Filter kategori/sektor berfungsi lokal; filter status publikasi belum (field demo `isActive`) |
| FR-03 | Demo | Manfaat/fitur/harga tampil; label konsultasi/`custom_quote` belum diterapkan sebagai konsep (semua produk demo berharga tetap) |
| FR-04 | Belum | Form permintaan belum ada |
| FR-05 | Belum | Belum ada penyimpanan database/nomor referensi inquiry |
| FR-06 | Demo parsial | Hanya toggle aktif; create/edit/archive belum ada |
| FR-07 | Belum | Manajemen kategori belum ada |
| FR-08 | Belum | Workflow inquiry admin belum ada |
| FR-09 | Belum | Proteksi admin saat ini simulasi browser (MSW), bukan auth/otorisasi server/database |
| FR-10 | Belum | Audit log belum ada (mengikuti inquiry) |
| NFR-01 | Demo terpenuhi | Responsif terverifikasi browser desktop + 390px tanpa overflow |
| NFR-02 | Belum | Validasi server belum ada (tidak ada server) |
| NFR-03 | Terpenuhi untuk demo | Data hanya di memori/data statis; tidak ada data penting di localStorage |
| NFR-04 | Terpenuhi saat ini | Tidak ditemukan secret di repo/frontend |
| NFR-05 | Belum | RLS menyusul backend Supabase (DT-005) |
| NFR-06 | Parsial | Meta description ada; Open Graph belum |
| NFR-07 | Demo parsial | Error UI berbahasa Indonesia ada di admin demo; error backend belum relevan |
| NFR-08 | Belum | Belum ada penyimpanan waktu (tidak ada DB) |
| NFR-09 | Belum | Harga demo memakai number JS untuk tampilan; perhitungan bisnis wajib numeric di DB (Phase 3) |
| NFR-10 | Belum | Backup/restore menyusul backend terkelola |

Konsekuensi: kriteria penerimaan §5 **belum terpenuhi** pada keadaan demo saat ini — terutama penyimpanan persisten, inquiry end-to-end (FR-04/05), dan proteksi server (FR-09). Status ini adalah baseline jujur untuk Phase 3–5, bukan kegagalan fase.
