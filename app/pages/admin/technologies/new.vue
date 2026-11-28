<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'New Technology | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const toast = useAdminToast();
const formRef = ref(null);
const submitting = ref(false);
const submitError = ref('');
const serverFieldErrors = ref({});

async function onSubmit(payload) {
  submitError.value = '';
  serverFieldErrors.value = {};
  submitting.value = true;
  try {
    await $fetch('/api/admin/technologies', { method: 'POST', body: payload });
    formRef.value?.markSaved();
    toast.success('Technology created.');
    await navigateTo('/admin/technologies');
  } catch (err) {
    const message = extractApiError(err, 'Could not create technology.');
    submitError.value = message;
    const conflictField = err?.data?.data?.field || err?.data?.field;
    if (conflictField === 'name' || conflictField === 'slug') {
      serverFieldErrors.value = { [conflictField]: message };
    }
    toast.error(message);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Add technology"
      subtitle="Add a reusable technology entry for the Homepage showcase and project tags."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Technologies', to: '/admin/technologies' }, { label: 'New' }]"
    />
    <div v-if="submitError" class="admin-alert admin-alert-error" role="alert"><p>{{ submitError }}</p></div>
    <AdminTechnologyForm
      ref="formRef"
      :submitting="submitting"
      :server-field-errors="serverFieldErrors"
      submit-label="Create technology"
      @submit="onSubmit"
    />
  </div>
</template>
