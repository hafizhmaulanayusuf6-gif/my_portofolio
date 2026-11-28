<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Technologies | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const toast = useAdminToast();
const { data, pending, error, refresh } = await useAsyncData('admin-technologies', () => (
  requestFetch('/api/admin/technologies')
), {
  getCachedData: () => undefined,
});

const search = ref('');
const categoryFilter = ref('all');
const busyId = ref('');
const deleteTarget = ref(null);
const deleting = ref(false);

const items = computed(() => data.value?.items || []);
const categories = computed(() => [...new Set(items.value.map((i) => i.category).filter(Boolean))]);

const filteredItems = computed(() => {
  const q = search.value.trim().toLowerCase();
  return items.value.filter((item) => {
    if (q && !item.name.toLowerCase().includes(q) && !item.slug.toLowerCase().includes(q)) return false;
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) return false;
    return true;
  });
});

async function quickPatch(tech, patch, msg) {
  busyId.value = tech.id;
  try {
    await $fetch(`/api/admin/technologies/${tech.id}`, { method: 'PUT', body: { quickPatch: true, ...patch } });
    toast.success(msg);
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not update technology.'));
  } finally {
    busyId.value = '';
  }
}

const deleteMessage = computed(() => {
  if (!deleteTarget.value) return '';
  const count = deleteTarget.value.project_count || 0;
  if (count > 0) {
    const names = (deleteTarget.value.linked_project_titles || []).join(', ');
    return `"${deleteTarget.value.name}" is currently linked to ${count} project(s): ${names}. Deleting it will unlink it from those projects and remove any uploaded custom icon.`;
  }
  return `Delete "${deleteTarget.value.name}" from the technology catalog?`;
});

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  const targetName = deleteTarget.value.name;
  try {
    await $fetch(`/api/admin/technologies/${deleteTarget.value.id}?confirmUnlink=true`, { method: 'DELETE' });
    toast.success(`"${targetName}" was deleted and can be added again.`);
    deleteTarget.value = null;
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not delete technology.'));
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Technologies"
      subtitle="Centralized catalog reused across the Homepage showcase and project technology tags."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Technologies' }]"
    >
      <template #actions>
        <NuxtLink class="admin-btn" to="/admin/technologies/new">Add technology</NuxtLink>
      </template>
    </AdminPageHeader>

    <div v-if="error" class="admin-alert admin-alert-error" role="alert"><p>{{ extractApiError(error, 'Could not load technologies.') }}</p></div>

    <div class="admin-toolbar">
      <label class="visually-hidden" for="tech-search">Search technologies</label>
      <input id="tech-search" v-model="search" class="admin-input admin-search-input" type="search" placeholder="Search technologies...">
      <label class="visually-hidden" for="tech-cat-filter">Filter by category</label>
      <select id="tech-cat-filter" v-model="categoryFilter" class="admin-select" style="width: auto;">
        <option value="all">All categories</option>
        <option v-for="cat in categories" :key="cat" :value="cat">{{ cat }}</option>
      </select>
    </div>

    <p v-if="pending" role="status">Loading technologies...</p>

    <div v-else-if="!filteredItems.length" class="admin-empty">
      <h2>{{ items.length ? 'No matching technologies.' : 'No technologies yet.' }}</h2>
      <p>Add tools and frameworks here so they can be linked to projects and displayed publicly.</p>
      <div class="admin-empty-actions">
        <NuxtLink class="admin-btn admin-btn-sm" to="/admin/technologies/new">Add technology</NuxtLink>
      </div>
    </div>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Technology</th>
            <th>Category</th>
            <th>Color</th>
            <th>Projects</th>
            <th>Showcase</th>
            <th>Order</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tech in filteredItems" :key="tech.id">
            <td>
              <div style="display: flex; align-items: center; gap: 10px;">
                <TechIcon :name="tech.icon_name || ''" :label="tech.name" :icon-url="tech.iconPreviewUrl || ''" :color="tech.color || ''" />
                <div>
                  <NuxtLink class="admin-row-title" :to="`/admin/technologies/${tech.id}/edit`">{{ tech.name }}</NuxtLink>
                  <span class="admin-row-meta">{{ tech.slug }}</span>
                </div>
              </div>
            </td>
            <td>{{ tech.category }}</td>
            <td>
              <span v-if="tech.color">
                <span class="admin-color-swatch" :style="{ backgroundColor: tech.color }" />{{ tech.color }}
              </span>
              <span v-else class="admin-row-meta">Default</span>
            </td>
            <td>{{ tech.project_count }}</td>
            <td>
              <AdminStatusBadge
                :variant="tech.is_published ? 'published' : 'draft'"
                :label="tech.is_published ? 'Published' : 'Catalog only'"
              />
            </td>
            <td>
              <div class="admin-order-controls">
                <span>{{ tech.sort_order }}</span>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === tech.id || tech.sort_order <= 0" aria-label="Move order earlier" @click="quickPatch(tech, { sort_order: Math.max(0, tech.sort_order - 1) }, 'Order updated.')">-</button>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === tech.id" aria-label="Move order later" @click="quickPatch(tech, { sort_order: tech.sort_order + 1 }, 'Order updated.')">+</button>
              </div>
            </td>
            <td>
              <div class="admin-row-actions">
                <NuxtLink class="admin-btn admin-btn-secondary admin-btn-sm" :to="`/admin/technologies/${tech.id}/edit`">Edit</NuxtLink>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === tech.id" @click="quickPatch(tech, { is_published: !tech.is_published }, tech.is_published ? 'Hidden from Homepage showcase.' : 'Published to Homepage showcase.')">
                  {{ tech.is_published ? 'Unpublish' : 'Publish' }}
                </button>
                <button class="admin-btn admin-btn-danger-outline admin-btn-sm" type="button" @click="deleteTarget = tech">Delete</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminConfirmDialog
      :open="Boolean(deleteTarget)"
      title="Delete technology?"
      :message="deleteMessage"
      confirm-label="Delete technology"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
