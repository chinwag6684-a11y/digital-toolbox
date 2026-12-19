-- 0011: Form Builder dinamis (D-32, transisi bertahap).
-- Relasional (form_fields/form_conditions) = sumber kebenaran saat DRAFT.
-- Snapshot jsonb pada form_template_versions = sumber kebenaran RUNTIME setelah publish
-- (dibekukan oleh aksi publish; versi published immutable).

create table if not exists public.form_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 150),
  key text not null unique check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.form_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.form_templates(id) on delete cascade,
  version int not null check (version >= 1),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  snapshot jsonb not null default '{"fields":[],"conditions":[]}'::jsonb
    check (jsonb_typeof(snapshot) = 'object'
           and jsonb_typeof(snapshot->'fields') = 'array'
           and jsonb_typeof(snapshot->'conditions') = 'array'),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_id, version)
);

create table if not exists public.form_fields (
  id uuid primary key default gen_random_uuid(),
  template_version_id uuid not null references public.form_template_versions(id) on delete cascade,
  field_key text not null check (char_length(field_key) between 1 and 80),
  label text not null check (char_length(label) between 1 and 150),
  field_type text not null check (field_type in
    ('text','textarea','number','email','phone','dropdown','radio','checkbox',
     'date','address','repeater','url','hidden','file','image')),
  placeholder text,
  help_text text,
  required boolean not null default false,
  default_value text,
  options jsonb check (options is null or jsonb_typeof(options) = 'array'),
  validation jsonb not null default '{}'::jsonb check (jsonb_typeof(validation) = 'object'),
  display_order int not null default 0,
  is_active boolean not null default true,
  unique (template_version_id, field_key)
);

create table if not exists public.form_conditions (
  id uuid primary key default gen_random_uuid(),
  template_version_id uuid not null references public.form_template_versions(id) on delete cascade,
  source_field_key text not null,
  operator text not null check (operator in ('eq','neq','contains','gt','lt','is_empty','is_not_empty')),
  compare_value text,
  target_field_key text not null,
  logic text not null default 'and' check (logic in ('and','or')),
  display_order int not null default 0
);

create index if not exists form_fields_version_order_idx
  on public.form_fields (template_version_id, display_order);

alter table public.products
  add column if not exists form_template_id uuid references public.form_templates(id) on delete restrict,
  add column if not exists form_template_version int;

create trigger set_form_templates_updated_at
  before update on public.form_templates
  for each row execute function public.set_updated_at();
create trigger set_form_template_versions_updated_at
  before update on public.form_template_versions
  for each row execute function public.set_updated_at();

alter table public.form_templates enable row level security;
alter table public.form_template_versions enable row level security;
alter table public.form_fields enable row level security;
alter table public.form_conditions enable row level security;

create policy form_templates_admin_all on public.form_templates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy form_template_versions_admin_all on public.form_template_versions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy form_template_versions_public_read on public.form_template_versions
  for select to anon using (status = 'published');
create policy form_fields_admin_all on public.form_fields
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy form_fields_public_read on public.form_fields
  for select to anon using (exists (
    select 1 from public.form_template_versions v
    where v.id = form_fields.template_version_id and v.status = 'published'));
create policy form_conditions_admin_all on public.form_conditions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy form_conditions_public_read on public.form_conditions
  for select to anon using (exists (
    select 1 from public.form_template_versions v
    where v.id = form_conditions.template_version_id and v.status = 'published'));
