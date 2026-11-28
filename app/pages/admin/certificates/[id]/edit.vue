<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Edit Certificate | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const requestFetch = useRequestFetch();
const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

const { data, pending, error } = await useAsyncData(`admin-cert-${route.params.id}`, () => (
  requestFetch(`/api/admin/certificates/${route.params.id}`)
));

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch(`/api/admin/certificates/${route.params.id}`, { method: 'PUT', body: payload });
    toast.success('Certificate updated.');
    await navigateTo('/admin/certificates');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not update certificate.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      :title="data?.item?.title ? `Edit: ${data.item.title}` : 'Edit certificate'"
      subtitle="Update certificate details, replace files, or toggle visibility."
      :breadcrumbs="[
        { label: 'Admin', to: '/admin' },
        { label: 'Certificates', to: '/admin/certificates' },
        { label: 'Edit' },
      ]"
    />

    <div v-if="error" class="admin-alert admin-alert-error" role="alert">
      <p>{{ extractApiError(error, 'Could not load certificate.') }}</p>
    </div>
    <p v-else-if="pending" role="status">Loading certificate...</p>

    <template v-else-if="data?.item">
      <div v-if="submitError" class="admin-alert admin-alert-error" role="alert">
        <p>{{ submitError }}</p>
      </div>
      <AdminCertificateForm
        :initial="data.item"
        :submitting="submitting"
        submit-label="Save changes"
        @submit="onSubmit"
      />
    </template>
  </div>
</template>
