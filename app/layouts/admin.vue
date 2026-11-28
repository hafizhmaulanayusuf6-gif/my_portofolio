<script setup>
const route = useRoute();
const { session, logout } = useAdminAuth();
const drawerOpen = ref(false);
const menuToggleRef = ref(null);
const loggingOut = ref(false);

const navItems = [
  { label: 'Overview', to: '/admin', exact: true },
  { label: 'Projects', to: '/admin/projects' },
  { label: 'Certificates', to: '/admin/certificates' },
  { label: 'Skills', to: '/admin/skills' },
  { label: 'Technologies', to: '/admin/technologies' },
  { label: 'Experiences', to: '/admin/experiences' },
];

function isActive(item) {
  if (item.exact) return route.path === item.to;
  return route.path === item.to || route.path.startsWith(`${item.to}/`);
}

function closeDrawer() {
  drawerOpen.value = false;
}

function onKeydown(event) {
  if (event.key === 'Escape' && drawerOpen.value) {
    closeDrawer();
    nextTick(() => menuToggleRef.value?.focus());
  }
}

async function handleLogout() {
  loggingOut.value = true;
  await logout();
  loggingOut.value = false;
}

watch(() => route.fullPath, () => {
  closeDrawer();
});

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div class="admin-shell">
    <a class="skip-link" href="#admin-main">Skip to admin content</a>

    <div
      v-if="drawerOpen"
      class="admin-drawer-backdrop"
      aria-hidden="true"
      @click="closeDrawer"
    />

    <aside
      id="admin-sidebar"
      class="admin-sidebar"
      :class="{ 'is-open': drawerOpen }"
      aria-label="Admin navigation"
    >
      <div class="admin-sidebar-brand">
        <NuxtLink class="wordmark" to="/admin" aria-label="FIZZ.dev Admin Overview">
          F I Z Z<span>.dev</span>
        </NuxtLink>
        <span class="admin-brand-tag">Admin</span>
        <button
          class="admin-drawer-close"
          type="button"
          aria-label="Close navigation menu"
          @click="closeDrawer"
        >
          Close
        </button>
      </div>

      <nav class="admin-nav">
        <ul>
          <li v-for="item in navItems" :key="item.to">
            <NuxtLink
              class="admin-nav-link"
              :to="item.to"
              :aria-current="isActive(item) ? 'page' : undefined"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="admin-sidebar-foot">
        <NuxtLink class="admin-nav-link admin-nav-secondary" to="/">
          Back to Portfolio
        </NuxtLink>
        <button
          class="admin-nav-link admin-nav-logout"
          type="button"
          :disabled="loggingOut"
          @click="handleLogout"
        >
          {{ loggingOut ? 'Signing out...' : 'Logout' }}
        </button>
      </div>
    </aside>

    <div class="admin-workspace">
      <header class="admin-topbar">
        <div class="admin-topbar-left">
          <button
            ref="menuToggleRef"
            class="admin-menu-trigger"
            type="button"
            aria-controls="admin-sidebar"
            :aria-expanded="drawerOpen"
            @click="drawerOpen = !drawerOpen"
          >
            Menu
          </button>
          <span class="admin-topbar-title">Portfolio Studio</span>
        </div>

        <div class="admin-topbar-right">
          <span v-if="session.user?.email" class="admin-user-email">{{ session.user.email }}</span>
          <NuxtLink class="admin-topbar-site-link" to="/" target="_blank" rel="noopener noreferrer">
            View live site
          </NuxtLink>
          <LayoutThemeToggle />
        </div>
      </header>

      <main id="admin-main" class="admin-main">
        <slot />
      </main>
    </div>

    <AdminToast />
  </div>
</template>
