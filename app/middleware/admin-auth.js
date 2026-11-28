export default defineNuxtRouteMiddleware(async (to) => {
  const { fetchSession } = useAdminAuth();
  const session = await fetchSession(true);

  if (to.path === '/admin/login') {
    if (session.authenticated && session.isAdmin) {
      return navigateTo('/admin');
    }
    return;
  }

  if (!session.authenticated) {
    return navigateTo({
      path: '/admin/login',
      query: { redirect: to.fullPath },
    });
  }

  if (!session.isAdmin) {
    return navigateTo({
      path: '/admin/login',
      query: { reason: 'forbidden' },
    });
  }
});
