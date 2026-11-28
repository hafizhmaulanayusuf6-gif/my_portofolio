import { createError, readBody } from 'h3';
import {
  clearAdminSessionCookies,
  createAuthenticatedSupabaseClient,
  createPublicSupabaseClient,
  disableAdminCaching,
  getSupabaseConfig,
  setAdminSessionCookies,
  verifyAdminAllowlist,
} from '../../../utils/supabase.js';

export default defineEventHandler(async (event) => {
  disableAdminCaching(event);
  const config = getSupabaseConfig(event);

  if (!config.configured) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Supabase is not configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY first.',
    });
  }

  const body = await readBody(event);
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');

  if (!email || !password) {
    throw createError({ statusCode: 400, statusMessage: 'Email and password are required.' });
  }

  const client = createPublicSupabaseClient(event);
  const { data, error } = await client.auth.signInWithPassword({ email, password });

  if (error || !data?.session?.access_token || !data?.user) {
    clearAdminSessionCookies(event);
    throw createError({ statusCode: 401, statusMessage: 'Invalid email or password.' });
  }

  const authedClient = createAuthenticatedSupabaseClient(event, data.session.access_token);
  const isAdmin = await verifyAdminAllowlist(authedClient, data.user.id);

  if (!isAdmin) {
    await authedClient.auth.signOut().catch(() => {});
    clearAdminSessionCookies(event);
    throw createError({
      statusCode: 403,
      statusMessage: 'Access denied. Your account is not listed in the portfolio admin allowlist.',
    });
  }

  setAdminSessionCookies(event, data.session);

  return {
    authenticated: true,
    isAdmin: true,
    user: {
      id: data.user.id,
      email: data.user.email || email,
    },
  };
});
