-- 0015: pricing rules + price history (Phase 1). Semua nominal integer rupiah (D-09).
-- Perubahan harga = rule versi baru (valid_from baru, lama diberi valid_to); tidak ada edit
-- diam-diam pada rule nonaktif. Pajak/diskon TIDAK diaktifkan di sini — parameter
-- tax/discount hanya dapat ditambahkan setelah keputusan pemilik (belum diputuskan).

create table if not exists public.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  package_id uuid references public.packages(id) on delete cascade,
  model text not null check (model in ('fixed','quantity','size','variation','addon','tiered','subscription','usage','quotation')),
  params jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object'),
  version int not null default 1 check (version >= 1),
  is_active boolean not null default true,
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((product_id is not null) <> (package_id is not null)),
  check (valid_to is null or valid_to > valid_from)
);

create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  package_id uuid references public.packages(id) on delete set null,
  previous_rule jsonb,
  new_rule jsonb,
  reason text,
  actor uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists pricing_rules_product_active_idx
  on public.pricing_rules (product_id, is_active, valid_from desc);
create index if not exists price_history_product_idx
  on public.price_history (product_id, created_at desc);

create trigger set_pricing_rules_updated_at
  before update on public.pricing_rules
  for each row execute function public.set_updated_at();

alter table public.pricing_rules enable row level security;
alter table public.price_history enable row level security;

create policy pricing_rules_admin_all on public.pricing_rules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy pricing_rules_public_read on public.pricing_rules
  for select to anon using (is_active and exists (
    select 1 from public.products p
    where p.id = pricing_rules.product_id and p.status = 'published'));
create policy price_history_admin_all on public.price_history
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
