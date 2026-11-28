import { disableAdminCaching, getAdminSessionContext } from '../../../utils/supabase.js';

export default defineEventHandler(async (event) => {
  disableAdminCaching(event);
  const ctx = await getAdminSessionContext(event);

  return {
    configured: ctx.configured,
    authenticated: ctx.authenticated,
    isAdmin: ctx.isAdmin,
    user: ctx.user,
  };
});
