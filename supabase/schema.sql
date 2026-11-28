-- Combined additive portfolio schema (mirrors supabase/migrations/001 + 002 + 003).
-- Safe to run on an existing Supabase project: uses IF NOT EXISTS and never drops tables.
-- Prefer running supabase/migrations/001..004 in sequence for step-by-step execution.

create extension if not exists pgcrypto;

-- 1. Tables and constraints (from 001_portfolio_content_tables.sql)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.set_portfolio_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  short_description text,
  description text not null,
  thumbnail_url text,
  cover_path text,
  image_alt text,
  image_width integer not null default 1280,
  image_height integer not null default 800,
  category text not null,
  category_label text,
  project_status text,
  technologies text[] not null default '{}',
  github_url text,
  demo_url text,
  live_url text,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects add column if not exists short_description text;
alter table public.projects add column if not exists cover_path text;
alter table public.projects add column if not exists project_status text;
alter table public.projects add column if not exists live_url text;
alter table public.projects alter column thumbnail_url drop not null;
alter table public.projects alter column image_alt drop not null;
alter table public.projects alter column category_label drop not null;

update public.projects
set
  cover_path = coalesce(cover_path, thumbnail_url),
  live_url = coalesce(live_url, demo_url),
  short_description = coalesce(short_description, description)
where cover_path is null or live_url is null or short_description is null;

create index if not exists idx_projects_published_order
  on public.projects (is_published, sort_order, created_at desc);

create table if not exists public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_images_project_order
  on public.project_images (project_id, sort_order, created_at);

create table if not exists public.technologies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  category text not null default 'Other tools',
  icon_name text,
  icon_url text,
  color text,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_technologies_published_order
  on public.technologies (is_published, sort_order, name);

create table if not exists public.project_technologies (
  project_id uuid not null references public.projects(id) on delete cascade,
  technology_id uuid not null references public.technologies(id) on delete cascade,
  primary key (project_id, technology_id)
);

create index if not exists idx_project_technologies_tech
  on public.project_technologies (technology_id);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null default 'Frontend Development',
  description text,
  icon text,
  icon_name text,
  sort_order integer not null default 0,
  is_visible boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.skills add column if not exists category text not null default 'Frontend Development';
alter table public.skills add column if not exists description text;
alter table public.skills add column if not exists icon_name text;
alter table public.skills add column if not exists is_published boolean not null default false;

update public.skills
set
  icon_name = coalesce(icon_name, icon),
  is_published = (is_published or is_visible)
where icon_name is null or (is_visible = true and is_published = false);

create index if not exists idx_skills_published_order
  on public.skills (is_published, sort_order, name);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  issuer text not null,
  issue_date date,
  expiry_date date,
  credential_id text,
  credential_url text,
  description text,
  image_path text,
  document_path text,
  document_type text,
  technologies text[] not null default '{}',
  is_featured boolean not null default false,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint certificates_document_type_check
    check (document_type is null or document_type in ('image', 'pdf'))
);

create index if not exists idx_certificates_published_order
  on public.certificates (is_published, is_featured desc, sort_order, issue_date desc);

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null,
  organization text,
  description text not null,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  location text,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experiences_dates_check
    check (
      (is_current = true and end_date is null)
      or (is_current = false and (start_date is null or end_date is null or end_date >= start_date))
    )
);

create index if not exists idx_experiences_published_order
  on public.experiences (is_published, sort_order, start_date desc);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_portfolio_updated_at();

drop trigger if exists trg_technologies_updated_at on public.technologies;
create trigger trg_technologies_updated_at
  before update on public.technologies
  for each row execute function public.set_portfolio_updated_at();

drop trigger if exists trg_skills_updated_at on public.skills;
create trigger trg_skills_updated_at
  before update on public.skills
  for each row execute function public.set_portfolio_updated_at();

drop trigger if exists trg_certificates_updated_at on public.certificates;
create trigger trg_certificates_updated_at
  before update on public.certificates
  for each row execute function public.set_portfolio_updated_at();

drop trigger if exists trg_experiences_updated_at on public.experiences;
create trigger trg_experiences_updated_at
  before update on public.experiences
  for each row execute function public.set_portfolio_updated_at();

-- 2. Grants, admin helper, and RLS policies (from 002_portfolio_rls_policies.sql)
grant usage on schema public to anon, authenticated;
revoke all on function public.set_portfolio_updated_at() from public, anon, authenticated;

create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

revoke all on function public.is_portfolio_admin() from public, anon;
grant execute on function public.is_portfolio_admin() to authenticated;

alter table public.admin_users enable row level security;
alter table public.projects enable row level security;
alter table public.project_images enable row level security;
alter table public.technologies enable row level security;
alter table public.project_technologies enable row level security;
alter table public.skills enable row level security;
alter table public.certificates enable row level security;
alter table public.experiences enable row level security;

revoke all on public.admin_users from public, anon, authenticated;
grant select on public.admin_users to authenticated;

revoke all on public.projects from public, anon, authenticated;
revoke all on public.project_images from public, anon, authenticated;
revoke all on public.technologies from public, anon, authenticated;
revoke all on public.skills from public, anon, authenticated;
revoke all on public.certificates from public, anon, authenticated;
revoke all on public.experiences from public, anon, authenticated;
revoke all on public.project_technologies from public, anon, authenticated;

grant select on public.projects to anon;
grant select on public.project_images to anon;
grant select on public.technologies to anon;
grant select on public.skills to anon;
grant select on public.certificates to anon;
grant select on public.experiences to anon;
grant select on public.project_technologies to anon;

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_images to authenticated;
grant select, insert, update, delete on public.technologies to authenticated;
grant select, insert, update, delete on public.skills to authenticated;
grant select, insert, update, delete on public.certificates to authenticated;
grant select, insert, update, delete on public.experiences to authenticated;
grant select, insert, delete on public.project_technologies to authenticated;

drop policy if exists "Admins can verify their own allowlist entry" on public.admin_users;
create policy "Admins can verify their own allowlist entry"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid());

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

drop policy if exists "Public can read published project images" on public.project_images;
create policy "Public can read published project images"
  on public.project_images for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_images.project_id and p.is_published = true));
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

drop policy if exists "Public can read published project technologies" on public.project_technologies;
create policy "Public can read published project technologies"
  on public.project_technologies for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_technologies.project_id and p.is_published = true));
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

-- 3. Storage buckets and access policies (from 003_portfolio_storage_setup.sql)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('portfolio-public', 'portfolio-public', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('portfolio-private', 'portfolio-private', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read published portfolio assets" on storage.objects;
create policy "Public can read published portfolio assets"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'portfolio-public');
drop policy if exists "Admin can read private portfolio assets" on storage.objects;
create policy "Admin can read private portfolio assets"
  on storage.objects for select to authenticated
  using (bucket_id = 'portfolio-private' and public.is_portfolio_admin());
drop policy if exists "Admin can upload portfolio assets" on storage.objects;
create policy "Admin can upload portfolio assets"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('portfolio-public', 'portfolio-private') and public.is_portfolio_admin());
drop policy if exists "Admin can update portfolio assets" on storage.objects;
create policy "Admin can update portfolio assets"
  on storage.objects for update to authenticated
  using (bucket_id in ('portfolio-public', 'portfolio-private') and public.is_portfolio_admin())
  with check (bucket_id in ('portfolio-public', 'portfolio-private') and public.is_portfolio_admin());
drop policy if exists "Admin can delete portfolio assets" on storage.objects;
create policy "Admin can delete portfolio assets"
  on storage.objects for delete to authenticated
  using (bucket_id in ('portfolio-public', 'portfolio-private') and public.is_portfolio_admin());
