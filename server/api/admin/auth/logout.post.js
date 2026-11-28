import { getCookie } from 'h3';
import {
  ACCESS_COOKIE,
  clearAdminSessionCookies,
  createAuthenticatedSupabaseClient,
  disableAdminCaching,
} from '../../../utils/supabase.js';

export default defineEventHandler(async (event) => {
  disableAdminCaching(event);
  const accessToken = getCookie(event, ACCESS_COOKIE);

  if (accessToken) {
    const client = createAuthenticatedSupabaseClient(event, accessToken);
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
  }

  clearAdminSessionCookies(event);
  return { ok: true };
});
