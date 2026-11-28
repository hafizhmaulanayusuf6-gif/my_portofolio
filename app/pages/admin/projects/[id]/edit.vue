<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Edit Project | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const requestFetch = useRequestFetch();
const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

const { data, pending, error } = await useAsyncData(`admin-project-${route.params.id}`, async () => {
  const [projRes, techRes] = await Promise.all([
    requestFetch(`/api/admin/projects/${route.params.id}`),
    requestFetch('/api/admin/technologies'),
  ]);
  return { project: projRes.item, technologies: techRes.items || [] };
});

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch(`/api/admin/projects/${route.params.id}`, {
      method: 'PUT',
      body: payload,
    });
    toast.success('Project updated.');
    await navigateTo('/admin/projects');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not update project.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      :title="data?.project?.title ? `Edit: ${data.project.title}` : 'Edit project'"
      subtitle="Update project metadata, technologies, media files, and visibility."
      :breadcrumbs="[
        { label: 'Admin', to: '/admin' },
        { label: 'Projects', to: '/admin/projects' },
        { label: 'Edit' },
      ]"
    />

    <div v-if="error" class="admin-alert admin-alert-error" role="alert">
      <p>{{ extractApiError(error, 'Could not load project.') }}</p>
    </div>
    <p v-else-if="pending" role="status">Loading project...</p>

    <template v-else-if="data?.project">
      <div v-if="submitError" class="admin-alert admin-alert-error" role="alert">
        <p>{{ submitError }}</p>
      </div>
      <AdminProjectForm
        :initial="data.project"
        :technologies="data.technologies"
        :submitting="submitting"
        submit-label="Save changes"
        @submit="onSubmit"
      />
    </template>
  </div>
</template>
