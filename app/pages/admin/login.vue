<script setup>
definePageMeta({
  layout: false,
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Admin Sign In | FIZZ.dev Portfolio',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const { session, login } = useAdminAuth();

const email = ref('');
const password = ref('');
const submitting = ref(false);
const errorMessage = ref(
  route.query.reason === 'forbidden'
    ? 'Access denied. Your signed-in account is not authorized as a portfolio administrator.'
    : '',
);

async function onSubmit() {
  errorMessage.value = '';
  const trimmedEmail = email.value.trim();
  if (!trimmedEmail || !password.value) {
    errorMessage.value = 'Enter both your email address and password.';
    return;
  }

  submitting.value = true;
  try {
    await login(trimmedEmail, password.value);
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/admin')
      ? route.query.redirect
      : '/admin';
    await navigateTo(redirect);
  } catch (err) {
    errorMessage.value = extractApiError(err, 'Sign in failed. Verify your credentials and admin allowlist status.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <main class="admin-login-page">
    <section class="admin-login-card" aria-labelledby="admin-login-title">
      <div class="admin-login-brand">
        <NuxtLink class="wordmark" to="/" aria-label="Return to FIZZ.dev portfolio">
          F I Z Z<span>.dev</span>
        </NuxtLink>
        <div class="admin-login-brand-actions">
          <span class="admin-brand-tag">Private Admin</span>
          <LayoutThemeToggle />
        </div>
      </div>

      <h1 id="admin-login-title">Sign in to Portfolio Admin</h1>
      <p class="admin-login-lead">
        Manage projects, certificates, skills, technologies, and experiences stored in Supabase.
      </p>

      <div v-if="session.checked && !session.configured" class="admin-alert admin-alert-info" role="status">
        <p>
          Supabase environment variables are not configured yet. Set
          <code>NUXT_PUBLIC_SUPABASE_URL</code> and
          <code>NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, apply the SQL migrations, and follow
          <code>supabase/ADMIN_SETUP.md</code> to authorize your admin account.
        </p>
      </div>

      <div v-if="errorMessage" class="admin-alert admin-alert-error" role="alert">
        <p>{{ errorMessage }}</p>
      </div>

      <form class="admin-login-form" novalidate @submit.prevent="onSubmit">
        <div class="admin-field">
          <label class="admin-label" for="admin-email">Email</label>
          <input
            id="admin-email"
            v-model="email"
            class="admin-input"
            type="email"
            autocomplete="email"
            placeholder="email@example.com"
            required
            :disabled="submitting"
          >
        </div>

        <div class="admin-field">
          <label class="admin-label" for="admin-password">Password</label>
          <input
            id="admin-password"
            v-model="password"
            class="admin-input"
            type="password"
            autocomplete="current-password"
            placeholder="Enter your password"
            required
            :disabled="submitting"
          >
        </div>

        <button class="admin-btn" type="submit" :disabled="submitting || (session.checked && !session.configured)">
          {{ submitting ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>

      <div class="admin-login-foot">
        <NuxtLink class="admin-inline-link" to="/">Return to public portfolio</NuxtLink>
        <span class="admin-field-hint">Single-admin allowlist</span>
      </div>
    </section>
  </main>
</template>
