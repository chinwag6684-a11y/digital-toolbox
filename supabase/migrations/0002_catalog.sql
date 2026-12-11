-- 0002_catalog.sql
-- Digital Toolbox — katalog: categories, products, product_plans.
-- Mengikuti docs/DATABASE_SPECIFICATION.md §2.2–§2.4, §6.
-- Policy baca publik product_plans (bergantung produk published) ada di 0004.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index categories_public_idx on public.categories (is_active, sort_order);

create trigger set_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null
    references public.categories (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 150),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text not null,
  description text not null,
  product_type text not null
    check (product_type in ('saas', 'web_app', 'template', 'service')),
  target_industries text[] not null default '{}',
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);

create index products_category_idx on public.products (category_id);
create index products_public_idx on public.products (status, featured, published_at desc);
create index products_industries_gin on public.products using gin (target_industries);

create trigger set_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- published_at diisi otomatis saat produk pertama kali published. CHECK
-- (status='published' => published_at terisi) dievaluasi setelah trigger ini.
create or replace function public.set_product_published_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end;
$$;

create trigger set_products_published_at
  before insert or update of status on public.products
  for each row execute function public.set_product_published_at();

create table public.product_plans (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    references public.products (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  billing_type text not null
    check (billing_type in ('one_time', 'monthly', 'yearly', 'custom_quote')),
  price_amount numeric(14,2),
  currency_code text not null default 'IDR'
    check (char_length(currency_code) = 3),
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (billing_type = 'custom_quote' and price_amount is null)
    or (billing_type <> 'custom_quote' and price_amount is not null and price_amount >= 0)
  )
);

create index product_plans_product_idx on public.product_plans (product_id, is_active);

create trigger set_product_plans_updated_at
  before update on public.product_plans
  for each row execute function public.set_updated_at();

comment on table public.products is
  'Hanya status published yang terlihat publik (RLS). Penghapusan via arsip (status=archived), bukan hard delete oleh aplikasi.';
comment on column public.product_plans.price_amount is
  'NULL khusus custom_quote; harga nol non-custom diizinkan secara skema tetapi UI wajib membedakannya dari konsultasi.';

-- ---------------------------------------------------------------------------
-- Row Level Security — katalog
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_plans enable row level security;

create policy "categories: baca aktif atau admin"
  on public.categories for select
  using (is_active or public.is_admin());

create policy "categories: tulis hanya admin"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "products: baca published atau admin"
  on public.products for select
  using (status = 'published' or public.is_admin());

create policy "products: tulis hanya admin"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "product_plans: tulis hanya admin"
  on public.product_plans for all
  using (public.is_admin())
  with check (public.is_admin());
