import { createError, readBody, setResponseHeader } from 'h3';
import {
  clearAdminSessionCookies,
  createAuthenticatedSupabaseClient,
  createPublicSupabaseClient,
  disableAdminCaching,
  getSupabaseConfig,
  setAdminSessionCookies,
  verifyAdminAllowlist,
} from '../../../utils/supabase.js';
import {
  checkRateLimit,
  clearRateLimit,
  getClientIp,
  recordFailedAttempt,
} from '../../../utils/rateLimit.js';

const LOGIN_MAX_ATTEMPTS = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export default defineEventHandler(async (event) => {
  disableAdminCaching(event);
  const config = getSupabaseConfig(event);

  if (!config.configured) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Supabase is not configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY first.',
    });
  }

  const rateKey = `admin-login:${getClientIp(event)}`;
  const limit = checkRateLimit(rateKey, { maxAttempts: LOGIN_MAX_ATTEMPTS, windowMs: LOGIN_WINDOW_MS });
  if (!limit.allowed) {
    setResponseHeader(event, 'Retry-After', String(limit.retryAfterSeconds));
    throw createError({
      statusCode: 429,
      statusMessage: `Too many failed sign-in attempts. Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s) before trying again.`,
    });
  }

  const body = await readBody(event);
  const email = String(body?.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(body?.password || '');

  if (!email || !password || password.length > 256) {
    throw createError({ statusCode: 400, statusMessage: 'Email and password are required.' });
  }

  const client = createPublicSupabaseClient(event);
  const { data, error } = await client.auth.signInWithPassword({ email, password });

  if (error || !data?.session?.access_token || !data?.user) {
    recordFailedAttempt(rateKey, { windowMs: LOGIN_WINDOW_MS });
    clearAdminSessionCookies(event);
    throw createError({ statusCode: 401, statusMessage: 'Invalid email or password.' });
  }

  const authedClient = createAuthenticatedSupabaseClient(event, data.session.access_token);
  const isAdmin = await verifyAdminAllowlist(authedClient, data.user.id);

  if (!isAdmin) {
    recordFailedAttempt(rateKey, { windowMs: LOGIN_WINDOW_MS });
    await authedClient.auth.signOut().catch(() => {});
    clearAdminSessionCookies(event);
    throw createError({
      statusCode: 403,
      statusMessage: 'Access denied. Your account is not listed in the portfolio admin allowlist.',
    });
  }

  clearRateLimit(rateKey);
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
