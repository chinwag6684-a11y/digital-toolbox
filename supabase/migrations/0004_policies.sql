-- 0004_policies.sql
-- Digital Toolbox — penyelesaian policy lintas tabel.
-- Mengikuti docs/DATABASE_SPECIFICATION.md §6 dan docs/SECURITY_MATRIX.md.

-- Baca publik paket aktif HANYA bila produk induk published.
-- (Policy tulis admin untuk product_plans sudah dibuat di 0002.)
create policy "product_plans: baca aktif dari produk published atau admin"
  on public.product_plans for select
  using (
    public.is_admin()
    or (
      is_active
      and exists (
        select 1 from public.products p
        where p.id = product_plans.product_id
          and p.status = 'published'
      )
    )
  );

-- Riwayat inquiry: baca hanya admin pada MVP.
-- Insert/update/delete tidak diberi policy: hanya trigger SECURITY DEFINER
-- (0003) dan service role Edge Function yang menulis.
create policy "inquiry_events: baca hanya admin"
  on public.inquiry_events for select
  using (public.is_admin());

-- Dokumentasi artistik untuk peninjau keamanan:
comment on policy "product_plans: baca aktif dari produk published atau admin"
  on public.product_plans is
  'Memastikan paket produk draft/archived tidak pernah bocor ke publik.';
comment on policy "inquiry_events: baca hanya admin"
  on public.inquiry_events is
  'Append-only dari sisi aplikasi; tidak ada policy tulis untuk anon/authenticated.';
