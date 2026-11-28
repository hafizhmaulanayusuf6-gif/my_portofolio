-- Additive migration 003: Supabase Storage buckets and access policies
-- Two buckets keep published public assets separate from private draft uploads:
--   1. portfolio-public  (public = true)  -> approved assets for published records
--   2. portfolio-private (public = false) -> draft uploads accessed only via admin signed URLs

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'portfolio-public',
    'portfolio-public',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'portfolio-private',
    'portfolio-private',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read access ONLY for intentionally published public bucket
drop policy if exists "Public can read published portfolio assets" on storage.objects;
create policy "Public can read published portfolio assets"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'portfolio-public');

-- Private draft bucket read restricted strictly to approved portfolio admin
drop policy if exists "Admin can read private portfolio assets" on storage.objects;
create policy "Admin can read private portfolio assets"
  on storage.objects for select to authenticated
  using (bucket_id = 'portfolio-private' and public.is_portfolio_admin());

-- Upload, update/move, and delete on both buckets restricted strictly to approved admin
drop policy if exists "Admin can upload portfolio assets" on storage.objects;
create policy "Admin can upload portfolio assets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('portfolio-public', 'portfolio-private')
    and public.is_portfolio_admin()
  );

drop policy if exists "Admin can update portfolio assets" on storage.objects;
create policy "Admin can update portfolio assets"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('portfolio-public', 'portfolio-private')
    and public.is_portfolio_admin()
  )
  with check (
    bucket_id in ('portfolio-public', 'portfolio-private')
    and public.is_portfolio_admin()
  );

drop policy if exists "Admin can delete portfolio assets" on storage.objects;
create policy "Admin can delete portfolio assets"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('portfolio-public', 'portfolio-private')
    and public.is_portfolio_admin()
  );
