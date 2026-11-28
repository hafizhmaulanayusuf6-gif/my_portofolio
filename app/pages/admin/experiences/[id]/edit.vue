<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Edit Experience | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const requestFetch = useRequestFetch();
const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

const { data, pending, error } = await useAsyncData(`admin-exp-${route.params.id}`, () => (
  requestFetch(`/api/admin/experiences/${route.params.id}`)
));

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch(`/api/admin/experiences/${route.params.id}`, { method: 'PUT', body: payload });
    toast.success('Experience updated.');
    await navigateTo('/admin/experiences');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not update experience.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      :title="data?.item?.title ? `Edit: ${data.item.title}` : 'Edit experience'"
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Experiences', to: '/admin/experiences' }, { label: 'Edit' }]"
    />
    <div v-if="error" class="admin-alert admin-alert-error" role="alert"><p>{{ extractApiError(error, 'Could not load experience.') }}</p></div>
    <p v-else-if="pending" role="status">Loading experience...</p>
    <template v-else-if="data?.item">
      <div v-if="submitError" class="admin-alert admin-alert-error" role="alert"><p>{{ submitError }}</p></div>
      <AdminExperienceForm :initial="data.item" :submitting="submitting" submit-label="Save changes" @submit="onSubmit" />
    </template>
  </div>
</template>
