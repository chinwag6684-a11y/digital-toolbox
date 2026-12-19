Baik. Kita buat **flow pemesanan untuk setiap kategori jasa DigitalBox satu per satu**, supaya nantinya bisa diterapkan ke website dan sistem checkout.

Prinsip utama DigitalBox:

- Pelanggan tidak perlu membuat akun.
- Form pemesanan sesingkat mungkin.
- Pembayaran mudah melalui DANA, OVO, dan QRIS.
- Admin menerima notifikasi pesanan.
- Admin melakukan verifikasi dan approval.
- Produk dikirim otomatis atau manual sesuai jenis jasa.

Kita mulai dari kategori pertama.

# **1. Ebook**

Digital Product

Proses sederhana

[UNBREAKABLE - santiago ferro | Hotmart](https://images.openai.com/static-rsc-4/FqzeI5p8jHHEqlkI1ogI9ql0UXGVal_Jq6PkRUm6Xz1iTQDYcDQk9dQ7g1rO7t60S2cGeqcCxAh3yxllhula8BPhHfk09CeJ3q0munDVRzp7ndUvDV2t3fdZQ9NoaEg3wboEcM_7hgKgXSOQXt5nXFUNZNzfPm-ATiMpp9G0CVI?purpose=inline)

[hotmart.com](https://hotmart.com/en/marketplace/products/unbreakable/M100807185O?utm_source=chatgpt.com)

### **A. Flow pemesanan pelanggan**

1. **Pilih Ebook**

   Pelanggan membuka halaman ebook, membaca deskripsi, melihat preview, dan harga.
2. **Klik Beli Sekarang**

   Pelanggan diarahkan ke halaman checkout.
3. **Isi data pelanggan**
   - Nama lengkap
   - Alamat email
   - Nomor WhatsApp
4. **Pilih metode pembayaran**
   - DANA
   - OVO
   - QRIS
5. **Lakukan pembayaran**

   Pelanggan membayar sesuai nominal dan mengunggah bukti pembayaran.
6. **Menunggu verifikasi**

   Pesanan berstatus menunggu pembayaran diverifikasi admin.
7. **Ebook diterima**

   Setelah admin menyetujui pembayaran, pelanggan menerima link download melalui WhatsApp dan email.

### **B. Flow admin DigitalBox**

1. Admin menerima notifikasi pesanan baru.
2. Admin memeriksa nominal dan bukti pembayaran.
3. Admin klik **Approve Payment**.
4. Sistem mengirim link download ke WhatsApp dan email pelanggan.
5. Status pesanan berubah menjadi **Completed**.

### **C. Data yang dibutuhkan sistem**

| Data         | Keterangan                 |
| ------------ | -------------------------- |
| Order ID     | Nomor pesanan otomatis     |
| Nama         | Nama pelanggan             |
| Email        | Email penerima ebook       |
| WhatsApp     | Nomor penerima             |
| Produk       | Ebook yang dibeli          |
| Harga        | Harga produk               |
| Pembayaran   | DANA / OVO / QRIS          |
| Bukti bayar  | Upload gambar              |
| Status       | Pending / Paid / Completed |
| Download URL | Link ebook                 |

### **D. Status pesanan**

Menunggu pembayaran

Pending

Menunggu verifikasi

Review

Pembayaran disetujui

Paid

Ebook terkirim

Completed

### **E. Rekomendasi saya**

Untuk kategori Ebook, gunakan sistem **semi-otomatis** terlebih dahulu.

- Checkout otomatis.
- Nomor pesanan otomatis.
- Bukti pembayaran masuk ke dashboard admin.
- Admin melakukan approval.
- Pengiriman link download otomatis setelah approval.

Dengan begitu, admin tidak perlu mengirim ebook satu per satu secara manual.

## **Selanjutnya: Kategori kedua**

Kita lanjut secara berurutan ke **Undangan & Desain**.

Kategori ini perlu flow berbeda karena pelanggan mungkin harus memilih template, mengisi informasi acara, mengirim foto, dan melakukan revisi desain.

Kita pertahankan prinsip yang sama: sederhana bagi pelanggan, mudah dikelola admin, dan tidak membuat proses pemesanan terlalu panjang.