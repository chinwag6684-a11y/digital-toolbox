-- 0007_undangan_desain_details.sql
-- Konfigurasi khusus produk kategori Undangan & Desain: jenis acara/desain,
-- format hasil, tipe hasil (digital/cetak/keduanya), varian desain,
-- spesifikasi cetak bila ada, ketentuan revisi, kebutuhan pratinjau, dan
-- estimasi pengerjaan. Disimpan sebagai jsonb; kategori lain selalu NULL.
-- Penegakan "hanya undangan-desain" dilakukan di lapisan aplikasi (form
-- admin hanya menampilkan/mengirim field ini untuk kategori slug
-- 'undangan-desain'; mapper katalog hanya membacanya untuk slug tersebut).
-- CHECK di bawah memastikan struktur minimal setiap objek yang tersimpan.
-- Catatan: fulfillmentType 'digital' berarti file digital/siap cetak dan
-- tidak mencakup pencetakan atau pengiriman fisik.

alter table public.products
  add column undangan_desain_details jsonb;

alter table public.products
  add constraint products_undangan_desain_details_shape
  check (
    undangan_desain_details is null
    or (
      jsonb_typeof(undangan_desain_details) = 'object'
      and char_length(coalesce(undangan_desain_details ->> 'eventTypes', '')) between 1 and 200
      and (undangan_desain_details ->> 'fulfillmentType') in (
        'digital',
        'cetak',
        'digital-dan-cetak'
      )
    )
  );

comment on column public.products.undangan_desain_details is
  'Konfigurasi khusus Undangan & Desain (UndanganDesainDetails): eventTypes + fulfillmentType wajib. Hanya untuk produk kategori slug undangan-desain.';
