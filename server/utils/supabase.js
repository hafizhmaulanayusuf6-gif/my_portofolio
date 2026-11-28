import { createClient } from '@supabase/supabase-js';
import { createError, deleteCookie, getCookie, getRequestURL, setCookie, setResponseHeader } from 'h3';

export const ACCESS_COOKIE = 'sb-portfolio-access';
export const REFRESH_COOKIE = 'sb-portfolio-refresh';

export function getSupabaseConfig(event) {
  const config = useRuntimeConfig(event);
  const url = String(config.public?.supabaseUrl || '').trim().replace(/\/+$/, '');
  const publishableKey = String(config.public?.supabasePublishableKey || '').trim();
  return {
    url,
    publishableKey,
    configured: Boolean(url && publishableKey),
  };
}

export function createPublicSupabaseClient(event) {
  const { url, publishableKey, configured } = getSupabaseConfig(event);
  if (!configured) return null;

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function createAuthenticatedSupabaseClient(event, accessToken) {
  const { url, publishableKey, configured } = getSupabaseConfig(event);
  if (!configured || !accessToken) return null;

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

function isSecureRequest(event) {
  if (process.env.NODE_ENV === 'production') {
    const reqUrl = getRequestURL(event);
    return reqUrl.protocol === 'https:' || event.node?.req?.headers?.['x-forwarded-proto'] === 'https';
  }
  return false;
}

export function setAdminSessionCookies(event, session) {
  const secure = isSecureRequest(event);
  const baseOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
  };

  setCookie(event, ACCESS_COOKIE, session.access_token, {
    ...baseOptions,
    maxAge: Math.max(60, Number(session.expires_in) || 3600),
  });

  if (session.refresh_token) {
    setCookie(event, REFRESH_COOKIE, session.refresh_token, {
      ...baseOptions,
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}

export function clearAdminSessionCookies(event) {
  const secure = isSecureRequest(event);
  const options = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  deleteCookie(event, ACCESS_COOKIE, options);
  deleteCookie(event, REFRESH_COOKIE, options);
}

export function disableAdminCaching(event) {
  setResponseHeader(event, 'Cache-Control', 'no-store, no-cache, must-revalidate, private');
  setResponseHeader(event, 'Pragma', 'no-cache');
}

export async function verifyAdminAllowlist(supabase, userId) {
  if (!supabase || !userId) return false;
  const rpcResult = await supabase.rpc('is_portfolio_admin');
  if (!rpcResult.error) return Boolean(rpcResult.data);

  // Fallback check via RLS-scoped admin_users select (returns a row only for allowlisted user_id)
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) return false;
  return Boolean(data?.user_id === userId);
}

export async function getAdminSessionContext(event) {
  const config = getSupabaseConfig(event);
  if (!config.configured) {
    return { configured: false, authenticated: false, isAdmin: false, user: null, supabase: null, config };
  }

  let accessToken = getCookie(event, ACCESS_COOKIE) || '';
  const refreshToken = getCookie(event, REFRESH_COOKIE) || '';

  if (!accessToken && !refreshToken) {
    return { configured: true, authenticated: false, isAdmin: false, user: null, supabase: null, config };
  }

  const baseClient = createPublicSupabaseClient(event);
  let user = null;

  if (accessToken) {
    const { data, error } = await baseClient.auth.getUser(accessToken);
    if (!error && data?.user) {
      user = data.user;
    }
  }

  // Refresh session automatically when access token expired but refresh token is still valid
  if (!user && refreshToken) {
    const { data, error } = await baseClient.auth.refreshSession({ refresh_token: refreshToken });
    if (!error && data?.session?.access_token && data?.user) {
      accessToken = data.session.access_token;
      user = data.user;
      setAdminSessionCookies(event, data.session);
    } else {
      clearAdminSessionCookies(event);
    }
  }

  if (!user || !accessToken) {
    return { configured: true, authenticated: false, isAdmin: false, user: null, supabase: null, config };
  }

  const authedClient = createAuthenticatedSupabaseClient(event, accessToken);
  const isAdmin = await verifyAdminAllowlist(authedClient, user.id);

  return {
    configured: true,
    authenticated: true,
    isAdmin,
    user: {
      id: user.id,
      email: user.email || '',
    },
    supabase: authedClient,
    config,
  };
}

export async function requirePortfolioAdmin(event) {
  disableAdminCaching(event);
  const ctx = await getAdminSessionContext(event);

  if (!ctx.configured) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Supabase is not configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to your environment.',
    });
  }

  if (!ctx.authenticated || !ctx.user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Authentication required. Please sign in to continue.',
    });
  }

  if (!ctx.isAdmin) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Access denied. This account is not authorized as a portfolio administrator.',
    });
  }

  return ctx;
}
