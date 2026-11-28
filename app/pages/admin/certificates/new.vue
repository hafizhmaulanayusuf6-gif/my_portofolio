<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'New Certificate | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch('/api/admin/certificates', { method: 'POST', body: payload });
    toast.success('Certificate saved.');
    await navigateTo('/admin/certificates');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not create certificate.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Add certificate"
      subtitle="Upload a genuine certificate image or PDF and choose Draft or Published visibility."
      :breadcrumbs="[
        { label: 'Admin', to: '/admin' },
        { label: 'Certificates', to: '/admin/certificates' },
        { label: 'New' },
      ]"
    />

    <div v-if="submitError" class="admin-alert admin-alert-error" role="alert">
      <p>{{ submitError }}</p>
    </div>

    <AdminCertificateForm :submitting="submitting" submit-label="Save certificate" @submit="onSubmit" />
  </div>
</template>
