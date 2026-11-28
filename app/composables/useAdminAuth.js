export function useAdminAuth() {
  const session = useState('admin-session', () => ({
    checked: false,
    configured: true,
    authenticated: false,
    isAdmin: false,
    user: null,
  }));

  async function fetchSession(force = false) {
    if (session.value.checked && !force) return session.value;
    const requestFetch = useRequestFetch();
    try {
      const data = await requestFetch('/api/admin/auth/session');
      session.value = {
        checked: true,
        configured: Boolean(data?.configured),
        authenticated: Boolean(data?.authenticated),
        isAdmin: Boolean(data?.isAdmin),
        user: data?.user || null,
      };
    } catch {
      session.value = {
        checked: true,
        configured: false,
        authenticated: false,
        isAdmin: false,
        user: null,
      };
    }
    return session.value;
  }

  async function login(email, password) {
    const data = await $fetch('/api/admin/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    session.value = {
      checked: true,
      configured: true,
      authenticated: Boolean(data?.authenticated),
      isAdmin: Boolean(data?.isAdmin),
      user: data?.user || null,
    };
    return session.value;
  }

  async function logout() {
    await $fetch('/api/admin/auth/logout', { method: 'POST' }).catch(() => {});
    session.value = {
      checked: true,
      configured: session.value.configured,
      authenticated: false,
      isAdmin: false,
      user: null,
    };
    await navigateTo('/admin/login');
  }

  return {
    session,
    fetchSession,
    login,
    logout,
  };
}
