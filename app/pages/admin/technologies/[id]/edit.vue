<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Edit Technology | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const requestFetch = useRequestFetch();
const toast = useAdminToast();
const formRef = ref(null);
const submitting = ref(false);
const submitError = ref('');
const serverFieldErrors = ref({});

const { data, pending, error } = await useAsyncData(`admin-tech-${route.params.id}`, () => (
  requestFetch(`/api/admin/technologies/${route.params.id}`)
), {
  getCachedData: () => undefined,
});

async function onSubmit(payload) {
  submitError.value = '';
  serverFieldErrors.value = {};
  submitting.value = true;
  try {
    await $fetch(`/api/admin/technologies/${route.params.id}`, { method: 'PUT', body: payload });
    formRef.value?.markSaved();
    toast.success('Technology updated. Related projects reflect the updated record.');
    await navigateTo('/admin/technologies');
  } catch (err) {
    const message = extractApiError(err, 'Could not update technology.');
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
      :title="data?.item?.name ? `Edit: ${data.item.name}` : 'Edit technology'"
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Technologies', to: '/admin/technologies' }, { label: 'Edit' }]"
    />
    <div v-if="error" class="admin-alert admin-alert-error" role="alert"><p>{{ extractApiError(error, 'Could not load technology.') }}</p></div>
    <p v-else-if="pending" role="status">Loading technology...</p>
    <template v-else-if="data?.item">
      <div v-if="submitError" class="admin-alert admin-alert-error" role="alert"><p>{{ submitError }}</p></div>
      <AdminTechnologyForm
        ref="formRef"
        :initial="data.item"
        :submitting="submitting"
        :server-field-errors="serverFieldErrors"
        submit-label="Save changes"
        @submit="onSubmit"
      />
    </template>
  </div>
</template>
