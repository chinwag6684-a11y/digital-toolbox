-- 0001_init.sql
-- Digital Toolbox — inisialisasi: ekstensi, fungsi bersama, tabel profiles,
-- trigger pembuatan profil & penjaga role, RLS profiles.
-- Mengikuti docs/DATABASE_SPECIFICATION.md §1, §2.1, §4, §6 dan docs/SECURITY_MATRIX.md.
-- CATATAN: file ini belum diterapkan ke project Supabase mana pun (menunggu
-- project dibuat pemilik — IMP-03 blocker eksternal).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Fungsi bersama
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- (is_admin / is_operator_or_admin dibuat setelah tabel profiles)

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  role text not null default 'customer'
    check (role in ('customer', 'admin', 'operator')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Profil dibuat otomatis saat user auth baru dibuat.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      split_part(new.email, '@', 1),
      'Pengguna'
    ),
    'customer'
  );
  return new;
end;
$$;

-- Fungsi is_admin & is_operator_or_admin (dipindah setelah tabel profiles dibuat)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.is_operator_or_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'operator')
  );
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Penjaga kolom profil: non-admin hanya boleh mengubah display_name.
-- role dan created_at tidak boleh diubah sendiri (role escalation / audit trail).
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin()
     and (new.role is distinct from old.role
          or new.created_at is distinct from old.created_at) then
    raise exception 'Perubahan role/created_at hanya oleh admin' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_profiles_role
  before update on public.profiles
  for each row execute function public.guard_profile_role();

comment on table public.profiles is
  'Profil aplikasi per user Supabase Auth. Role menentukan akses RLS (lihat SECURITY_MATRIX.md).';

-- ---------------------------------------------------------------------------
-- Row Level Security — profiles
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

create policy "profiles: baca milik sendiri atau admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "profiles: ubah milik sendiri atau admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

create policy "profiles: hapus hanya admin"
  on public.profiles for delete
  using (public.is_admin());
