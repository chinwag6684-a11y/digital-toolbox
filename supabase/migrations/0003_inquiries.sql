-- 0003_inquiries.sql
-- Digital Toolbox — permintaan konsultasi: inquiries, inquiry_events, trigger event.
-- Mengikuti docs/DATABASE_SPECIFICATION.md §2.5–§2.6, §4.

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique
    check (reference_code ~ '^INQ-[0-9]{8}-[A-Z0-9]{6}$'),
  product_id uuid references public.products (id) on delete set null,
  plan_id uuid references public.product_plans (id) on delete set null,
  contact_name text not null check (char_length(contact_name) between 1 and 100),
  business_name text check (business_name is null or char_length(business_name) <= 150),
  email text not null check (char_length(email) between 3 and 254),
  phone text check (phone is null or char_length(phone) <= 30),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost')),
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index inquiries_queue_idx on public.inquiries (status, created_at desc);
create index inquiries_product_idx on public.inquiries (product_id);
create index inquiries_assignee_idx on public.inquiries (assigned_to, status);
create index inquiries_email_idx on public.inquiries (email);
create index inquiries_email_created_idx on public.inquiries (email, created_at desc);

create trigger set_inquiries_updated_at
  before update on public.inquiries
  for each row execute function public.set_updated_at();

create table public.inquiry_events (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null
    references public.inquiries (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  old_status text check (old_status is null or old_status in
    ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost')),
  new_status text not null check (new_status in
    ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost')),
  note text,
  created_at timestamptz not null default now()
);

create index inquiry_events_inquiry_idx on public.inquiry_events (inquiry_id, created_at);

comment on table public.inquiry_events is
  'Append-only. Diisi trigger inquiries_status_event dan Edge Function create-inquiry. Aplikasi tidak mengupdate/menghapus baris ini.';

-- Trigger event: setiap perubahan status/penugasan oleh pengguna login dicatat.
-- Bila dipanggil service role (Edge Function memperbarui), actor menjadi NULL (sistem).
create or replace function public.record_inquiry_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status
     or new.assigned_to is distinct from old.assigned_to then
    insert into public.inquiry_events (inquiry_id, actor_id, old_status, new_status, note)
    values (
      new.id,
      auth.uid(),
      old.status,
      new.status,
      case
        when new.assigned_to is distinct from old.assigned_to
          and new.status is not distinct from old.status
          then 'Penugasan diperbarui'
        else null
      end
    );
  end if;
  return new;
end;
$$;

create trigger inquiries_status_event
  after update of status, assigned_to on public.inquiries
  for each row execute function public.record_inquiry_event();

-- ---------------------------------------------------------------------------
-- Row Level Security — inquiries
-- MVP admin-only (D-08): tidak ada policy publik selain yang di 0004 untuk events.
-- Pembuatan inquiry publik HANYA via Edge Function create-inquiry (service role),
-- sehingga tabel ini sengaja tidak memiliki policy INSERT untuk anon/authenticated.
-- ---------------------------------------------------------------------------

alter table public.inquiries enable row level security;
alter table public.inquiry_events enable row level security;

create policy "inquiries: baca hanya admin"
  on public.inquiries for select
  using (public.is_admin());

create policy "inquiries: ubah hanya admin"
  on public.inquiries for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "inquiries: hapus hanya admin (operasi terencana)"
  on public.inquiries for delete
  using (public.is_admin());
