-- 0013: variasi produk (Phase 1). Tidak berversi: opsi = data aktif produk;
-- perubahan harga opsi dicatat ke price_history (0014). Jawaban lama menyimpan label saat dipilih.

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  selection_type text not null check (selection_type in ('single','multiple')),
  required boolean not null default false,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_variant_options (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  code text check (code is null or code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  price_delta_amount int check (price_delta_amount is null or price_delta_amount >= 0),
  is_active boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists product_variants_product_idx
  on public.product_variants (product_id, display_order);
create index if not exists product_variant_options_variant_idx
  on public.product_variant_options (variant_id, display_order);

create trigger set_product_variants_updated_at
  before update on public.product_variants
  for each row execute function public.set_updated_at();
create trigger set_product_variant_options_updated_at
  before update on public.product_variant_options
  for each row execute function public.set_updated_at();

alter table public.product_variants enable row level security;
alter table public.product_variant_options enable row level security;

create policy product_variants_admin_all on public.product_variants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy product_variant_options_admin_all on public.product_variant_options
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy product_variants_public_read on public.product_variants
  for select to anon using (is_active and exists (
    select 1 from public.products p where p.id = product_variants.product_id and p.status = 'published'));
create policy product_variant_options_public_read on public.product_variant_options
  for select to anon using (is_active and exists (
    select 1 from public.product_variants v
    join public.products p on p.id = v.product_id
    where v.id = product_variant_options.variant_id and v.is_active and p.status = 'published'));
