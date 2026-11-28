<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'New Skill | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const toast = useAdminToast();
const submitting = ref(false);
const submitError = ref('');

async function onSubmit(payload) {
  submitError.value = '';
  submitting.value = true;
  try {
    await $fetch('/api/admin/skills', { method: 'POST', body: payload });
    toast.success('Skill created.');
    await navigateTo('/admin/skills');
  } catch (err) {
    submitError.value = extractApiError(err, 'Could not create skill.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Add skill"
      subtitle="Add a competency area to your Skills section."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Skills', to: '/admin/skills' }, { label: 'New' }]"
    />
    <div v-if="submitError" class="admin-alert admin-alert-error" role="alert">
      <p>{{ submitError }}</p>
    </div>
    <AdminSkillForm :submitting="submitting" submit-label="Create skill" @submit="onSubmit" />
  </div>
</template>
