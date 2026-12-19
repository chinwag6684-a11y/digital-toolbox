-- 0012: submisi form terstruktur (Phase 1). Tulis hanya via Edge Function (service role
-- mem-bypass RLS); baca hanya admin. inquiries.message tetap dipertahankan selama dual-run (D-32).

create table if not exists public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  form_template_version_id uuid not null references public.form_template_versions(id) on delete restrict,
  product_id uuid references public.products(id) on delete restrict,
  inquiry_id uuid references public.inquiries(id) on delete cascade,
  context text not null default 'inquiry' check (context in ('inquiry')),
  created_at timestamptz not null default now()
);

create table if not exists public.form_answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.form_submissions(id) on delete cascade,
  field_key text not null check (char_length(field_key) between 1 and 80),
  field_type text not null,
  value_text text,
  value_number numeric,
  value_json jsonb
);

create index if not exists form_answers_submission_idx on public.form_answers (submission_id);
create index if not exists form_submissions_inquiry_idx on public.form_submissions (inquiry_id);

alter table public.form_submissions enable row level security;
alter table public.form_answers enable row level security;

-- Sengaja TIDAK ada policy anon/authenticated-user: hanya admin SELECT.
-- Penulisan melalui Edge Function service-role (bypass RLS) setelah validasi server.
create policy form_submissions_admin_read on public.form_submissions
  for select to authenticated using (public.is_admin());
create policy form_answers_admin_read on public.form_answers
  for select to authenticated using (public.is_admin());
