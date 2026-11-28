-- Additive migration 001: Portfolio content tables and admin allowlist
-- Safe to run on an existing database containing public.projects and public.skills.
-- Never drops or resets existing tables.

create extension if not exists pgcrypto;

-- 1. Administrator allowlist (manual provisioning only; references auth.users)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Helper trigger function to maintain updated_at timestamps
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

-- 2. Projects table (preserve existing columns and extend additively)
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

-- Allow projects without uploaded screenshots yet (e.g. 8 newly added repos)
alter table public.projects alter column thumbnail_url drop not null;
alter table public.projects alter column image_alt drop not null;
alter table public.projects alter column category_label drop not null;

-- Backfill cover_path and live_url from legacy columns without overwriting newer values
update public.projects
set
  cover_path = coalesce(cover_path, thumbnail_url),
  live_url = coalesce(live_url, demo_url),
  short_description = coalesce(short_description, description)
where cover_path is null or live_url is null or short_description is null;

create index if not exists idx_projects_published_order
  on public.projects (is_published, sort_order, created_at desc);

-- 3. Project gallery images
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

-- 4. Centralized technology catalog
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

-- 5. Many-to-many join between projects and technologies
create table if not exists public.project_technologies (
  project_id uuid not null references public.projects(id) on delete cascade,
  technology_id uuid not null references public.technologies(id) on delete cascade,
  primary key (project_id, technology_id)
);

create index if not exists idx_project_technologies_tech
  on public.project_technologies (technology_id);

-- 6. Skills table (broader competencies, preserving legacy columns safely)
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

-- Synchronize legacy columns on existing rows without losing data
update public.skills
set
  icon_name = coalesce(icon_name, icon),
  is_published = (is_published or is_visible)
where icon_name is null or (is_visible = true and is_published = false);

create index if not exists idx_skills_published_order
  on public.skills (is_published, sort_order, name);

-- 7. Certificates table (starts empty until genuine certificates are uploaded)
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

-- 8. Experiences table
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

-- Attach updated_at triggers idempotently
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
