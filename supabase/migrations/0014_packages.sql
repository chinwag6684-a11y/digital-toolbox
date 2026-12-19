-- 0014: paket multi-produk (Phase 1). Harga paket selalu dihitung server dari komponen
-- (price_amount diisi hasil hitung saat publish). Versi terbit immutable; perubahan = versi baru.

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 150),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  package_type text not null default 'product'
    check (package_type in ('product','service','subscription','usage','tiered','custom')),
  price_amount int check (price_amount is null or price_amount >= 0),
  normal_price_amount int check (normal_price_amount is null or normal_price_amount >= 0),
  valid_from timestamptz,
  valid_to timestamptz,
  max_purchase int check (max_purchase is null or max_purchase >= 1),
  featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_from is null or valid_to > valid_from)
);

create table if not exists public.package_versions (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  version int not null check (version >= 1),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(snapshot) = 'object'),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (package_id, version)
);

create table if not exists public.package_items (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  qty int not null default 1 check (qty >= 1),
  is_required boolean not null default true,
  display_order int not null default 0,
  unique (package_id, product_id)
);

create table if not exists public.package_addons (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  add_amount int not null check (add_amount >= 0),
  is_required boolean not null default false,
  display_order int not null default 0,
  unique (package_id, product_id)
);

create index if not exists package_items_package_idx on public.package_items (package_id, display_order);
create index if not exists package_addons_package_idx on public.package_addons (package_id, display_order);

create trigger set_packages_updated_at
  before update on public.packages
  for each row execute function public.set_updated_at();
create trigger set_package_versions_updated_at
  before update on public.package_versions
  for each row execute function public.set_updated_at();

alter table public.packages enable row level security;
alter table public.package_versions enable row level security;
alter table public.package_items enable row level security;
alter table public.package_addons enable row level security;

create policy packages_admin_all on public.packages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy packages_public_read on public.packages
  for select to anon using (status = 'published');
create policy package_versions_admin_all on public.package_versions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy package_versions_public_read on public.package_versions
  for select to anon using (status = 'published');
create policy package_items_admin_all on public.package_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy package_items_public_read on public.package_items
  for select to anon using (exists (
    select 1 from public.packages p where p.id = package_items.package_id and p.status = 'published'));
create policy package_addons_admin_all on public.package_addons
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy package_addons_public_read on public.package_addons
  for select to anon using (exists (
    select 1 from public.packages p where p.id = package_addons.package_id and p.status = 'published'));
