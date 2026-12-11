-- 0005_inquiry_workflow.sql
-- Digital Toolbox — IMP-09: workflow permintaan admin.
--
-- Tabel tidak berubah. `inquiry_events` tetap append-only dan hanya ditulis
-- oleh trigger SECURITY DEFINER. Agar catatan internal dapat tercatat pada
-- event yang sama dengan perubahan status/penugasan, RPC admin menitipkan
-- catatan melalui setting transaksi `app.inquiry_note` yang dibaca trigger.
-- Mengikuti docs/DATABASE_SPECIFICATION.md §2.5–§2.6 dan docs/API_CONTRACT.md §2.3.

create or replace function public.record_inquiry_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_note text := nullif(current_setting('app.inquiry_note', true), '');
begin
  if new.status is distinct from old.status
     or new.assigned_to is distinct from old.assigned_to
     or v_note is not null then
    insert into public.inquiry_events (inquiry_id, actor_id, old_status, new_status, note)
    values (
      new.id,
      auth.uid(),
      old.status,
      new.status,
      coalesce(
        v_note,
        case
          when new.assigned_to is distinct from old.assigned_to
            and new.status is not distinct from old.status
            then 'Penugasan diperbarui'
          else null
        end
      )
    );
  end if;
  return new;
end;
$$;

-- Satu jalur update workflow dari UI admin: status, catatan, dan/atau
-- penugasan diterapkan atomik, lalu trigger mencatat satu event audit.
create or replace function public.admin_update_inquiry(
  p_inquiry_id uuid,
  p_status text default null,
  p_note text default null,
  p_assign_to uuid default null,
  p_clear_assignee boolean default false
)
returns public.inquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inquiry public.inquiries;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengubah permintaan.'
      using errcode = '42501';
  end if;

  if p_status is not null and p_status not in
    ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost') then
    raise exception 'Status permintaan tidak valid.' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'Catatan terlalu panjang (maksimal 2000 karakter).'
      using errcode = '22001';
  end if;

  if p_status is null and v_note is null
     and p_assign_to is null and not p_clear_assignee then
    raise exception 'Tidak ada perubahan yang dikirim.' using errcode = '22023';
  end if;

  perform set_config('app.inquiry_note', coalesce(v_note, ''), true);

  update public.inquiries
     set status = coalesce(p_status, status),
         assigned_to = case
           when p_clear_assignee then null
           when p_assign_to is not null then p_assign_to
           else assigned_to
         end
   where id = p_inquiry_id
  returning * into v_inquiry;

  if not found then
    raise exception 'Permintaan tidak ditemukan.' using errcode = 'P0002';
  end if;

  return v_inquiry;
end;
$$;

comment on function public.admin_update_inquiry(uuid, text, text, uuid, boolean) is
  'Jalur update workflow admin (status/catatan/penugasan); trigger mencatat inquiry_events secara atomik.';

revoke all on function public.admin_update_inquiry(uuid, text, text, uuid, boolean) from public;
revoke all on function public.admin_update_inquiry(uuid, text, text, uuid, boolean) from anon;
grant execute on function public.admin_update_inquiry(uuid, text, text, uuid, boolean) to authenticated;
