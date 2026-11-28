<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Experiences | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const toast = useAdminToast();
const { data, pending, error, refresh } = await useAsyncData('admin-experiences', () => (
  requestFetch('/api/admin/experiences')
));

const busyId = ref('');
const deleteTarget = ref(null);
const deleting = ref(false);
const items = computed(() => data.value?.items || []);

function formatPeriod(exp) {
  const fmt = (val) => {
    if (!val) return '';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(d);
  };
  const start = fmt(exp.start_date);
  const end = exp.is_current ? 'Present' : fmt(exp.end_date);
  if (start && end) return `${start} to ${end}`;
  if (start) return start;
  if (exp.is_current) return 'Current';
  return 'Ongoing / undated';
}

async function quickPatch(exp, patch, msg) {
  busyId.value = exp.id;
  try {
    await $fetch(`/api/admin/experiences/${exp.id}`, { method: 'PUT', body: { quickPatch: true, ...patch } });
    toast.success(msg);
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not update experience.'));
  } finally {
    busyId.value = '';
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await $fetch(`/api/admin/experiences/${deleteTarget.value.id}`, { method: 'DELETE' });
    toast.success(`Deleted "${deleteTarget.value.title}".`);
    deleteTarget.value = null;
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not delete experience.'));
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Experiences"
      subtitle="Manage learning and experience entries shown in the Homepage Experience timeline."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Experiences' }]"
    >
      <template #actions>
        <NuxtLink class="admin-btn" to="/admin/experiences/new">Add experience</NuxtLink>
      </template>
    </AdminPageHeader>

    <div v-if="error" class="admin-alert admin-alert-error" role="alert"><p>{{ extractApiError(error, 'Could not load experiences.') }}</p></div>
    <p v-if="pending" role="status">Loading experiences...</p>

    <div v-else-if="!items.length" class="admin-empty">
      <h2>No experiences yet.</h2>
      <p>Add your learning or development history to display in the Experience section.</p>
      <div class="admin-empty-actions">
        <NuxtLink class="admin-btn admin-btn-sm" to="/admin/experiences/new">Add experience</NuxtLink>
      </div>
    </div>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Period</th>
            <th>Status</th>
            <th>Order</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="exp in items" :key="exp.id">
            <td>
              <NuxtLink class="admin-row-title" :to="`/admin/experiences/${exp.id}/edit`">{{ exp.title }}</NuxtLink>
              <span v-if="exp.organization" class="admin-row-meta">{{ exp.organization }}</span>
            </td>
            <td>
              <span>{{ formatPeriod(exp) }}</span>
              <span v-if="exp.location" class="admin-row-meta">{{ exp.location }}</span>
            </td>
            <td>
              <div class="admin-row-actions">
                <AdminStatusBadge
                  :variant="exp.is_published ? 'published' : 'draft'"
                  :label="exp.is_published ? 'Published' : 'Draft'"
                />
                <AdminStatusBadge v-if="exp.is_current" variant="featured" label="Current" />
              </div>
            </td>
            <td>
              <div class="admin-order-controls">
                <span>{{ exp.sort_order }}</span>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === exp.id || exp.sort_order <= 0" aria-label="Move order earlier" @click="quickPatch(exp, { sort_order: Math.max(0, exp.sort_order - 1) }, 'Order updated.')">-</button>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === exp.id" aria-label="Move order later" @click="quickPatch(exp, { sort_order: exp.sort_order + 1 }, 'Order updated.')">+</button>
              </div>
            </td>
            <td>
              <div class="admin-row-actions">
                <NuxtLink class="admin-btn admin-btn-secondary admin-btn-sm" :to="`/admin/experiences/${exp.id}/edit`">Edit</NuxtLink>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === exp.id" @click="quickPatch(exp, { is_published: !exp.is_published }, exp.is_published ? 'Experience hidden.' : 'Experience published.')">
                  {{ exp.is_published ? 'Unpublish' : 'Publish' }}
                </button>
                <button class="admin-btn admin-btn-danger-outline admin-btn-sm" type="button" @click="deleteTarget = exp">Delete</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminConfirmDialog
      :open="Boolean(deleteTarget)"
      title="Delete experience?"
      :message="deleteTarget ? `Delete &quot;${deleteTarget.title}&quot; permanently?` : ''"
      confirm-label="Delete experience"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
