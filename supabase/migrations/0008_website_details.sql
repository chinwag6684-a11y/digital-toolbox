-- 0008_website_details.sql
-- Konfigurasi khusus produk kategori Website: jenis website, jumlah halaman
-- bila berlaku, ruang lingkup paket, materi dari pelanggan, status
-- domain/hosting, estimasi, dan ketentuan revisi. Disimpan sebagai jsonb;
-- kategori lain selalu NULL. Tidak ada kolom kredensial apa pun.
-- Penegakan "hanya website" dilakukan di lapisan aplikasi (form admin hanya
-- menampilkan/mengirim field ini untuk kategori slug 'website'; mapper
-- katalog hanya membacanya untuk slug tersebut). CHECK di bawah memastikan
-- struktur minimal setiap objek yang tersimpan.

alter table public.products
  add column website_details jsonb;

alter table public.products
  add constraint products_website_details_shape
  check (
    website_details is null
    or (
      jsonb_typeof(website_details) = 'object'
      and (website_details ->> 'websiteType') in (
        'one-page',
        'profil-usaha',
        'link-in-bio',
        'reservasi-sederhana',
        'lainnya'
      )
      and (website_details ->> 'domainHostingStatus') in (
        'termasuk',
        'tidak-termasuk',
        'opsional'
      )
    )
  );

comment on column public.products.website_details is
  'Konfigurasi khusus Website (WebsiteDetails): websiteType + domainHostingStatus wajib. Hanya untuk produk kategori slug website. Tidak menyimpan kredensial.';
