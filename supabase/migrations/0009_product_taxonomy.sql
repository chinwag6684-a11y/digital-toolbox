-- 0009: taksonomi produk eksplisit (D-31 LOCKED, pemilik 2026-12-11).
-- product_type diperluas ke 6 nilai Master; nilai lama (saas/web_app/template/service)
-- dipetakan agar baris lama tetap valid. sales_model + fulfillment_type nullable (produk lama).
-- Migration ini ADITIF terhadap 0001-0008 yang belum diterapkan di project nyata mana pun.

alter table public.products
  add column if not exists sales_model text
    check (sales_model in ('fixed','variable','quantity','package','subscription',
                          'pay-per-use','request-quotation','custom-project')),
  add column if not exists fulfillment_type text
    check (fulfillment_type in ('internal','vendor','auto-digital','manual-digital',
                                'shipping','license','hybrid')),
  add column if not exists sku text,
  add column if not exists processing_time_text text;

create unique index if not exists products_sku_unique_idx
  on public.products (sku) where sku is not null;

alter table public.products drop constraint if exists products_product_type_check;

update public.products set product_type = case product_type
  when 'saas' then 'subscription'
  when 'web_app' then 'digital'
  when 'template' then 'digital'
  when 'service' then 'service'
  else product_type end
where product_type in ('saas','web_app','template','service');

alter table public.products
  add constraint products_product_type_check
  check (product_type in ('physical','digital','service','professional','subscription','hybrid'));
