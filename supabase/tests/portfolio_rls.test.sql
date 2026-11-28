-- Non-destructive RLS verification script for Supabase SQL Editor / psql.
-- Runs inside a single transaction and rolls back all temporary fixtures at the end.
-- Validates:
--   - Anonymous visitor (anon)
--   - Authenticated non-admin with spoofed user_metadata
--   - Approved portfolio administrator (allowlisted in public.admin_users)
--   - admin_users isolation and write protection
--   - technologies RLS (published + published-project-linked readable; draft-only hidden)

begin;

do $$
declare
  v_instance_id uuid := '00000000-0000-0000-0000-000000000000'::uuid;
  v_admin_id uuid := gen_random_uuid();
  v_user_id uuid := gen_random_uuid();
  v_published_proj_id uuid;
  v_draft_proj_id uuid;
  v_pub_linked_tech_id uuid;
  v_draft_only_tech_id uuid;
  v_count integer;
  v_failed boolean;
begin
  if v_admin_id = v_user_id then
    raise exception 'Test setup error: admin and non-admin UUIDs must differ';
  end if;

  -- Create isolated test users inside this rolled-back transaction
  insert into auth.users (
    instance_id, id, aud, role, email,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (
      v_instance_id, v_admin_id, 'authenticated', 'authenticated',
      'rls-test-admin@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()
    ),
    (
      v_instance_id, v_user_id, 'authenticated', 'authenticated',
      'rls-test-user@example.invalid', '{}'::jsonb, '{"role":"admin","is_admin":true}'::jsonb, now(), now()
    );

  -- Only v_admin_id is allowlisted in public.admin_users (user_metadata on v_user_id must NOT grant access)
  insert into public.admin_users (user_id) values (v_admin_id);

  -- Seed temporary fixtures as postgres
  insert into public.projects (title, slug, description, category, is_published, sort_order)
  values ('RLS Published Test', 'rls-published-test', 'Published test row', 'Web App', true, 998)
  returning id into v_published_proj_id;

  insert into public.projects (title, slug, description, category, is_published, sort_order)
  values ('RLS Draft Test', 'rls-draft-test', 'Draft test row', 'Web App', false, 999)
  returning id into v_draft_proj_id;

  insert into public.technologies (name, slug, category, is_published, sort_order)
  values ('RLS Published Linked Tech', 'rls-pub-linked-tech', 'Frontend & UI', false, 998)
  returning id into v_pub_linked_tech_id;

  insert into public.technologies (name, slug, category, is_published, sort_order)
  values ('RLS Draft Only Tech', 'rls-draft-only-tech', 'Frontend & UI', false, 999)
  returning id into v_draft_only_tech_id;

  insert into public.project_technologies (project_id, technology_id)
  values
    (v_published_proj_id, v_pub_linked_tech_id),
    (v_draft_proj_id, v_draft_only_tech_id);

  -- ==========================================================================
  -- PHASE 1: Anonymous visitor (anon)
  -- ==========================================================================
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);

  -- 1a. anon CAN read published projects
  select count(*) into v_count from public.projects where id = v_published_proj_id;
  if v_count <> 1 then
    raise exception 'FAIL [1a]: anon could not read published project';
  end if;

  -- 1b. anon CAN read an unpublished catalog technology when linked to a published project
  select count(*) into v_count from public.technologies where id = v_pub_linked_tech_id;
  if v_count <> 1 then
    raise exception 'FAIL [1b]: anon could not read technology linked to published project';
  end if;

  -- 2a. anon CANNOT read draft projects
  select count(*) into v_count from public.projects where id = v_draft_proj_id;
  if v_count <> 0 then
    raise exception 'FAIL [2a]: anon was able to read draft project';
  end if;

  -- 2b. anon CANNOT read an unpublished technology linked only to a draft project
  select count(*) into v_count from public.technologies where id = v_draft_only_tech_id;
  if v_count <> 0 then
    raise exception 'FAIL [2b]: anon was able to read draft-only technology';
  end if;

  -- 2c. anon CANNOT read public.admin_users
  v_failed := false;
  begin
    perform count(*) from public.admin_users;
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [2c]: anon was able to query admin_users';
  end if;

  -- 3. anon CANNOT insert into content tables
  v_failed := false;
  begin
    insert into public.projects (title, slug, description, category, is_published)
    values ('Anon Hack', 'anon-hack', 'Should fail', 'Web App', true);
  exception when insufficient_privilege or check_violation then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [3]: anon was able to insert into projects';
  end if;

  -- 4. anon CANNOT update content tables
  v_failed := false;
  begin
    update public.projects set title = 'Anon Tampered' where id = v_published_proj_id;
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [4]: anon was able to update projects';
  end if;

  -- 5. anon CANNOT delete from content tables
  v_failed := false;
  begin
    delete from public.projects where id = v_published_proj_id;
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [5]: anon was able to delete projects';
  end if;

  -- Always reset role to postgres before switching to another role
  execute 'reset role';

  -- ==========================================================================
  -- PHASE 2: Authenticated non-admin (even with spoofed user_metadata)
  -- ==========================================================================
  execute 'set local role authenticated';
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_id::text, 'role', 'authenticated')::text,
    true
  );
  perform set_config('request.jwt.claim.sub', v_user_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);

  if auth.uid() is distinct from v_user_id then
    raise exception 'FAIL [6-setup]: auth.uid() did not match test non-admin UUID';
  end if;

  if public.is_portfolio_admin() then
    raise exception 'FAIL [6a]: non-admin user evaluated true for is_portfolio_admin()';
  end if;

  -- Non-admin sees 0 rows in admin_users and cannot insert into admin_users
  select count(*) into v_count from public.admin_users;
  if v_count <> 0 then
    raise exception 'FAIL [6b]: non-admin authenticated user saw rows in admin_users';
  end if;

  v_failed := false;
  begin
    insert into public.admin_users (user_id) values (v_user_id);
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [6c]: non-admin authenticated user inserted into admin_users';
  end if;

  -- Non-admin cannot read draft projects or draft-only technologies
  select count(*) into v_count from public.projects where id = v_draft_proj_id;
  if v_count <> 0 then
    raise exception 'FAIL [6d]: non-admin authenticated user read draft project';
  end if;

  select count(*) into v_count from public.technologies where id = v_draft_only_tech_id;
  if v_count <> 0 then
    raise exception 'FAIL [6e]: non-admin authenticated user read draft-only technology';
  end if;

  -- Non-admin cannot insert, update, or delete content tables
  v_failed := false;
  begin
    insert into public.certificates (slug, title, issuer, is_published)
    values ('non-admin-cert', 'Unauthorized Cert', 'Nobody', true);
  exception when insufficient_privilege or check_violation then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [6f]: non-admin authenticated user inserted certificate';
  end if;

  update public.projects set title = 'Non-Admin Edit' where id = v_published_proj_id;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL [6g]: non-admin authenticated user updated published project';
  end if;

  delete from public.projects where id = v_published_proj_id;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL [6h]: non-admin authenticated user deleted published project';
  end if;

  execute 'reset role';

  -- ==========================================================================
  -- PHASE 3: Approved portfolio administrator (allowlisted in public.admin_users)
  -- ==========================================================================
  execute 'set local role authenticated';
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text,
    true
  );
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);

  if auth.uid() is distinct from v_admin_id then
    raise exception 'FAIL [7-setup]: auth.uid() did not match test admin UUID';
  end if;

  if not public.is_portfolio_admin() then
    raise exception 'FAIL [7a]: approved admin evaluated false for is_portfolio_admin()';
  end if;

  -- Admin can read own allowlist entry, but still cannot mutate admin_users via API
  select count(*) into v_count from public.admin_users where user_id = v_admin_id;
  if v_count <> 1 then
    raise exception 'FAIL [7b]: approved admin could not verify own admin_users row';
  end if;

  v_failed := false;
  begin
    insert into public.admin_users (user_id) values (v_user_id);
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [7c]: authenticated role was able to insert into admin_users';
  end if;

  -- Admin can read draft projects and draft-only technologies
  select count(*) into v_count from public.projects where id = v_draft_proj_id;
  if v_count <> 1 then
    raise exception 'FAIL [7d]: approved admin could not read draft project';
  end if;

  select count(*) into v_count from public.technologies where id = v_draft_only_tech_id;
  if v_count <> 1 then
    raise exception 'FAIL [7e]: approved admin could not read draft-only technology';
  end if;

  -- Admin can INSERT, UPDATE (also verifies updated_at trigger works with revoked RPC execute), and DELETE
  insert into public.certificates (slug, title, issuer, is_published)
  values ('admin-test-cert', 'Admin Test Cert', 'Verification', false);

  update public.certificates set title = 'Admin Updated Cert' where slug = 'admin-test-cert';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'FAIL [7f]: approved admin could not update certificate';
  end if;

  delete from public.certificates where slug = 'admin-test-cert';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'FAIL [7g]: approved admin could not delete certificate';
  end if;

  execute 'reset role';

  raise notice 'ALL RLS SECURITY TESTS PASSED (ANON, NON-ADMIN, ADMIN, ADMIN_USERS, AND TECHNOLOGIES).';
end;
$$;

rollback;
