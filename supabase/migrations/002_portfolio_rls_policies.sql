-- Additive migration 002: Row Level Security (RLS), explicit schema/table grants, and admin authorization
-- Enforces least-privilege PostgreSQL grants and database-level RLS for all portfolio tables.

-- Ensure API roles can resolve objects in schema public (required when auto-grants are disabled)
grant usage on schema public to anon, authenticated;

-- Prevent trigger helper from being exposed as a callable PostgREST RPC
revoke all on function public.set_portfolio_updated_at() from public, anon, authenticated;

-- Stable admin authorization helper using fixed empty search_path.
-- Never relies on user-editable auth metadata.
create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_portfolio_admin() from public, anon;
grant execute on function public.is_portfolio_admin() to authenticated;

-- Enable RLS on every portfolio table
alter table public.admin_users enable row level security;
alter table public.projects enable row level security;
alter table public.project_images enable row level security;
alter table public.technologies enable row level security;
alter table public.project_technologies enable row level security;
alter table public.skills enable row level security;
alter table public.certificates enable row level security;
alter table public.experiences enable row level security;

-- Apply strict least-privilege table grants: REVOKE ALL first, then grant exact privileges needed.
-- 1. admin_users: hidden from anon; authenticated can only verify their own allowlist row (no writes via API)
revoke all on public.admin_users from public, anon, authenticated;
grant select on public.admin_users to authenticated;

-- 2. Full-CRUD content tables: anon = SELECT only; authenticated = SELECT/INSERT/UPDATE/DELETE (gated by RLS)
revoke all on public.projects from public, anon, authenticated;
revoke all on public.project_images from public, anon, authenticated;
revoke all on public.technologies from public, anon, authenticated;
revoke all on public.skills from public, anon, authenticated;
revoke all on public.certificates from public, anon, authenticated;
revoke all on public.experiences from public, anon, authenticated;

grant select on public.projects to anon;
grant select on public.project_images to anon;
grant select on public.technologies to anon;
grant select on public.skills to anon;
grant select on public.certificates to anon;
grant select on public.experiences to anon;

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_images to authenticated;
grant select, insert, update, delete on public.technologies to authenticated;
grant select, insert, update, delete on public.skills to authenticated;
grant select, insert, update, delete on public.certificates to authenticated;
grant select, insert, update, delete on public.experiences to authenticated;

-- 3. Join table project_technologies: no UPDATE needed (only SELECT/INSERT/DELETE for authenticated admin)
revoke all on public.project_technologies from public, anon, authenticated;
grant select on public.project_technologies to anon;
grant select, insert, delete on public.project_technologies to authenticated;

-- ============================================================================
-- RLS POLICIES (acyclic graph: technologies -> project_technologies -> projects)
-- ============================================================================

-- 1. admin_users policies (read own row only; provisioning happens via SQL Editor / postgres role)
drop policy if exists "Admins can verify their own allowlist entry" on public.admin_users;
create policy "Admins can verify their own allowlist entry"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid());

-- 2. projects policies
drop policy if exists "Public can read published projects" on public.projects;
create policy "Public can read published projects"
  on public.projects for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Admin can read all projects" on public.projects;
create policy "Admin can read all projects"
  on public.projects for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert projects" on public.projects;
create policy "Admin can insert projects"
  on public.projects for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can update projects" on public.projects;
create policy "Admin can update projects"
  on public.projects for update to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete projects" on public.projects;
create policy "Admin can delete projects"
  on public.projects for delete to authenticated
  using (public.is_portfolio_admin());

-- 3. project_images policies (public reads only images belonging to published projects)
drop policy if exists "Public can read published project images" on public.project_images;
create policy "Public can read published project images"
  on public.project_images for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_images.project_id
        and p.is_published = true
    )
  );

drop policy if exists "Admin can read all project images" on public.project_images;
create policy "Admin can read all project images"
  on public.project_images for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert project images" on public.project_images;
create policy "Admin can insert project images"
  on public.project_images for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can update project images" on public.project_images;
create policy "Admin can update project images"
  on public.project_images for update to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete project images" on public.project_images;
create policy "Admin can delete project images"
  on public.project_images for delete to authenticated
  using (public.is_portfolio_admin());

-- 4. technologies policies
-- Public visitors can read:
--   (a) technologies published to the Homepage showcase (is_published = true), OR
--   (b) catalog technologies linked to at least one published project (for project tags).
-- Technologies linked only to Draft projects remain hidden from public visitors.
drop policy if exists "Public can read published technologies" on public.technologies;
drop policy if exists "Public can read published or project-linked technologies" on public.technologies;
create policy "Public can read published or project-linked technologies"
  on public.technologies for select to anon, authenticated
  using (
    is_published = true
    or exists (
      select 1
      from public.project_technologies pt
      join public.projects p on p.id = pt.project_id
      where pt.technology_id = technologies.id
        and p.is_published = true
    )
  );

drop policy if exists "Admin can read all technologies" on public.technologies;
create policy "Admin can read all technologies"
  on public.technologies for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert technologies" on public.technologies;
create policy "Admin can insert technologies"
  on public.technologies for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can update technologies" on public.technologies;
create policy "Admin can update technologies"
  on public.technologies for update to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete technologies" on public.technologies;
create policy "Admin can delete technologies"
  on public.technologies for delete to authenticated
  using (public.is_portfolio_admin());

-- 5. project_technologies policies
drop policy if exists "Public can read published project technologies" on public.project_technologies;
create policy "Public can read published project technologies"
  on public.project_technologies for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_technologies.project_id
        and p.is_published = true
    )
  );

drop policy if exists "Admin can read all project technologies" on public.project_technologies;
create policy "Admin can read all project technologies"
  on public.project_technologies for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert project technologies" on public.project_technologies;
create policy "Admin can insert project technologies"
  on public.project_technologies for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete project technologies" on public.project_technologies;
create policy "Admin can delete project technologies"
  on public.project_technologies for delete to authenticated
  using (public.is_portfolio_admin());

-- 6. skills policies
drop policy if exists "Public can read visible skills" on public.skills;
drop policy if exists "Public can read published skills" on public.skills;
create policy "Public can read published skills"
  on public.skills for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Admin can read all skills" on public.skills;
create policy "Admin can read all skills"
  on public.skills for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert skills" on public.skills;
create policy "Admin can insert skills"
  on public.skills for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can update skills" on public.skills;
create policy "Admin can update skills"
  on public.skills for update to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete skills" on public.skills;
create policy "Admin can delete skills"
  on public.skills for delete to authenticated
  using (public.is_portfolio_admin());

-- 7. certificates policies
drop policy if exists "Public can read published certificates" on public.certificates;
create policy "Public can read published certificates"
  on public.certificates for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Admin can read all certificates" on public.certificates;
create policy "Admin can read all certificates"
  on public.certificates for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert certificates" on public.certificates;
create policy "Admin can insert certificates"
  on public.certificates for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can update certificates" on public.certificates;
create policy "Admin can update certificates"
  on public.certificates for update to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete certificates" on public.certificates;
create policy "Admin can delete certificates"
  on public.certificates for delete to authenticated
  using (public.is_portfolio_admin());

-- 8. experiences policies
drop policy if exists "Public can read published experiences" on public.experiences;
create policy "Public can read published experiences"
  on public.experiences for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Admin can read all experiences" on public.experiences;
create policy "Admin can read all experiences"
  on public.experiences for select to authenticated
  using (public.is_portfolio_admin());

drop policy if exists "Admin can insert experiences" on public.experiences;
create policy "Admin can insert experiences"
  on public.experiences for insert to authenticated
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can update experiences" on public.experiences;
create policy "Admin can update experiences"
  on public.experiences for update to authenticated
  using (public.is_portfolio_admin())
  with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete experiences" on public.experiences;
create policy "Admin can delete experiences"
  on public.experiences for delete to authenticated
  using (public.is_portfolio_admin());
