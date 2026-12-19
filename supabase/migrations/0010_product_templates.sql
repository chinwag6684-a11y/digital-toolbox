-- 0010: template produk berversi (Phase 1). Versi published immutable di aplikasi;
-- produk mengunci template_id + template_version.

create table if not exists public.product_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 150),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.product_templates(id) on delete cascade,
  version int not null check (version >= 1),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  product_type text check (product_type in ('physical','digital','service','professional','subscription','hybrid')),
  sales_model text check (sales_model in ('fixed','variable','quantity','package','subscription','pay-per-use','request-quotation','custom-project')),
  fulfillment_type text check (fulfillment_type in ('internal','vendor','auto-digital','manual-digital','shipping','license','hybrid')),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_id, version)
);

create index if not exists product_template_versions_template_idx
  on public.product_template_versions (template_id, version);

alter table public.products
  add column if not exists template_id uuid references public.product_templates(id) on delete restrict,
  add column if not exists template_version int;

create trigger set_product_templates_updated_at
  before update on public.product_templates
  for each row execute function public.set_updated_at();
create trigger set_product_template_versions_updated_at
  before update on public.product_template_versions
  for each row execute function public.set_updated_at();

alter table public.product_templates enable row level security;
alter table public.product_template_versions enable row level security;

create policy product_templates_admin_all on public.product_templates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy product_template_versions_admin_all on public.product_template_versions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy product_template_versions_public_read on public.product_template_versions
  for select to anon using (status = 'published');
