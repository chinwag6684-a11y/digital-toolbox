-- 0006_ebook_details.sql
-- Detail khusus produk kategori Ebook: format file, isi paket, bahasa, versi,
-- cara akses, batas/masa unduh. Disimpan sebagai jsonb agar tidak menambah
-- kolom terpisah per kategori; kategori lain selalu NULL.
-- Penegakan "hanya ebook" dilakukan di lapisan aplikasi (form admin hanya
-- menampilkan/mengirim field ini untuk kategori slug 'ebook', mapper katalog
-- hanya membaca field ini untuk slug 'ebook'). CHECK di bawah memastikan
-- struktur minimal setiap objek yang tersimpan.

alter table public.products
  add column ebook_details jsonb;

alter table public.products
  add constraint products_ebook_details_shape
  check (
    ebook_details is null
    or (
      jsonb_typeof(ebook_details) = 'object'
      and char_length(coalesce(ebook_details ->> 'fileFormat', '')) between 1 and 50
      and (ebook_details ->> 'accessMethod') in (
        'unduhan-langsung',
        'tautan-google-drive',
        'email',
        'tautan-wetransfer'
      )
    )
  );

comment on column public.products.ebook_details is
  'Detail khusus Ebook (EbookDetails): fileFormat + accessMethod wajib; fileCount/maxDownloads/downloadExpiryDays integer >= 1 bila diisi. Hanya untuk produk kategori slug ebook.';
