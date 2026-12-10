# Business Requirements & Software Requirements

**Status:** Draft — kebutuhan MVP.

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
