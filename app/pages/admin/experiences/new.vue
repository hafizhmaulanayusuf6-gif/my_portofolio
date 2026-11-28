<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'New Experience | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch('/api/admin/experiences', { method: 'POST', body: payload });
    toast.success('Experience created.');
    await navigateTo('/admin/experiences');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not create experience.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Add experience"
      subtitle="Add a learning milestone or experience entry to the Homepage timeline."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Experiences', to: '/admin/experiences' }, { label: 'New' }]"
    />
    <div v-if="submitError" class="admin-alert admin-alert-error" role="alert"><p>{{ submitError }}</p></div>
    <AdminExperienceForm :submitting="submitting" submit-label="Create experience" @submit="onSubmit" />
  </div>
</template>
