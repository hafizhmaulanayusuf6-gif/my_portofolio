<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Edit Skill | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const route = useRoute();
const requestFetch = useRequestFetch();
const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

const { data, pending, error } = await useAsyncData(`admin-skill-${route.params.id}`, () => (
  requestFetch(`/api/admin/skills/${route.params.id}`)
));

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch(`/api/admin/skills/${route.params.id}`, { method: 'PUT', body: payload });
    toast.success('Skill updated.');
    await navigateTo('/admin/skills');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not update skill.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      :title="data?.item?.name ? `Edit: ${data.item.name}` : 'Edit skill'"
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Skills', to: '/admin/skills' }, { label: 'Edit' }]"
    />
    <div v-if="error" class="admin-alert admin-alert-error" role="alert"><p>{{ extractApiError(error, 'Could not load skill.') }}</p></div>
    <p v-else-if="pending" role="status">Loading skill...</p>
    <template v-else-if="data?.item">
      <div v-if="submitError" class="admin-alert admin-alert-error" role="alert"><p>{{ submitError }}</p></div>
      <AdminSkillForm :initial="data.item" :submitting="submitting" submit-label="Save changes" @submit="onSubmit" />
    </template>
  </div>
</template>
