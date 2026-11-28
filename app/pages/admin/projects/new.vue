<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'New Project | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

const { data: techData } = await useAsyncData('admin-tech-options', () => (
  requestFetch('/api/admin/technologies')
));

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch('/api/admin/projects', {
      method: 'POST',
      body: payload,
    });
    toast.success('Project created.');
    await navigateTo('/admin/projects');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not create project.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Add project"
      subtitle="Create a new portfolio project record and upload optional cover or gallery screenshots."
      :breadcrumbs="[
        { label: 'Admin', to: '/admin' },
        { label: 'Projects', to: '/admin/projects' },
        { label: 'New' },
      ]"
    />

    <div v-if="submitError" class="admin-alert admin-alert-error" role="alert">
      <p>{{ submitError }}</p>
    </div>

    <AdminProjectForm
      :technologies="techData?.items || []"
      :submitting="submitting"
      submit-label="Create project"
      @submit="onSubmit"
    />
  </div>
</template>
