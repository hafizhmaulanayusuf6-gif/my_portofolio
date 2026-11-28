# Admin Provisioning Setup (Supabase Auth + Allowlist)

This portfolio uses a private single-administrator model. There is **no public registration page** and **no automatic admin promotion**. Only user UUIDs explicitly added to `public.admin_users` can sign in to `/admin` or modify portfolio records and Storage files.

## Prerequisites

1. A Supabase project with the SQL migrations applied in order:
   - `supabase/migrations/001_portfolio_content_tables.sql`
   - `supabase/migrations/002_portfolio_rls_policies.sql`
   - `supabase/migrations/003_portfolio_storage_setup.sql`
   - `supabase/migrations/004_portfolio_initial_data.sql`
2. Environment variables configured locally in `.env` (and in Vercel Project Settings for production):
   - `NUXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`)
   - `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_PUBLISHABLE_KEY`)

## Step 1: Create the administrator user in Supabase Auth

1. Open your Supabase Dashboard and navigate to **Authentication -> Users**.
2. Click **Add user -> Create new user**.
3. Enter your private administrator email and a strong password.
4. Keep **Auto Confirm User** enabled so the account is immediately ready for email/password login.
5. Click **Create user**.

> Recommended: In **Authentication -> Providers -> Email**, disable public sign-ups ("Allow new users to sign up" -> OFF) if you do not need any other user accounts in this Supabase project.

## Step 2: Copy the user's UUID

1. On the **Authentication -> Users** list, locate your newly created user.
2. Copy the **User UID** (UUID format, e.g., `00000000-0000-0000-0000-000000000000`).

## Step 3: Authorize the UUID in `public.admin_users`

1. Open **SQL Editor** in Supabase Dashboard.
2. Run the following query, replacing the placeholder UUID with your real User UID:

```sql
insert into public.admin_users (user_id)
values ('REPLACE-WITH-YOUR-AUTH-USER-UUID')
on conflict (user_id) do nothing;
```

## Step 4: Verify the administrator allowlist

Run this check in **SQL Editor**:

```sql
select a.user_id, u.email, a.created_at
from public.admin_users a
join auth.users u on u.id = a.user_id;
```

You should see exactly your administrator email and UUID.

Optionally run `supabase/tests/portfolio_rls.test.sql` in the SQL Editor to verify that anonymous users and non-admin authenticated users are blocked while approved admins have full CRUD access (the test script wraps everything in `BEGIN ... ROLLBACK` so no test data persists).

## Step 5: Log in to `/admin`

1. Start the Nuxt app (`npm run dev` or your Vercel deployment).
2. Navigate to `/admin/login`.
3. Sign in with your administrator email and password.
4. Upon successful authentication and allowlist verification, you are redirected to `/admin`.
5. Clicking **Logout** clears the HttpOnly session cookies and revokes the session before redirecting back to `/admin/login`.

## Backup & Migration Safety Checklist

- Always take a Supabase database backup or snapshot before running schema changes on an existing production database.
- All migrations in `supabase/migrations/` are additive (`create table if not exists`, `add column if not exists`) and never drop existing tables.
- `004_portfolio_initial_data.sql` and `seed.sql` use `on conflict do nothing` so re-running them never overwrites edits made through `/admin`.
