<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Skills | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const toast = useAdminToast();
const { data, pending, error, refresh } = await useAsyncData('admin-skills', () => (
  requestFetch('/api/admin/skills')
));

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
    if (q && !item.name.toLowerCase().includes(q) && !(item.description || '').toLowerCase().includes(q)) return false;
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) return false;
    return true;
  });
});

async function quickPatch(skill, patch, msg) {
  busyId.value = skill.id;
  try {
    await $fetch(`/api/admin/skills/${skill.id}`, { method: 'PUT', body: { quickPatch: true, ...patch } });
    toast.success(msg);
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not update skill.'));
  } finally {
    busyId.value = '';
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await $fetch(`/api/admin/skills/${deleteTarget.value.id}`, { method: 'DELETE' });
    toast.success(`Deleted "${deleteTarget.value.name}".`);
    deleteTarget.value = null;
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not delete skill.'));
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Skills"
      subtitle="Manage broader engineering competencies grouped by category on the public portfolio."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Skills' }]"
    >
      <template #actions>
        <NuxtLink class="admin-btn" to="/admin/skills/new">Add skill</NuxtLink>
      </template>
    </AdminPageHeader>

    <div v-if="error" class="admin-alert admin-alert-error" role="alert">
      <p>{{ extractApiError(error, 'Could not load skills.') }}</p>
    </div>

    <div class="admin-toolbar">
      <label class="visually-hidden" for="skill-search">Search skills</label>
      <input id="skill-search" v-model="search" class="admin-input admin-search-input" type="search" placeholder="Search skills...">
      <label class="visually-hidden" for="skill-cat-filter">Filter by category</label>
      <select id="skill-cat-filter" v-model="categoryFilter" class="admin-select" style="width: auto;">
        <option value="all">All categories</option>
        <option v-for="cat in categories" :key="cat" :value="cat">{{ cat }}</option>
      </select>
    </div>

    <p v-if="pending" role="status">Loading skills...</p>

    <div v-else-if="!filteredItems.length" class="admin-empty">
      <h2>{{ items.length ? 'No matching skills.' : 'No skills yet.' }}</h2>
      <p>Add your first competency area to display it in the Skills section.</p>
      <div class="admin-empty-actions">
        <NuxtLink class="admin-btn admin-btn-sm" to="/admin/skills/new">Add skill</NuxtLink>
      </div>
    </div>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Skill</th>
            <th>Category</th>
            <th>Status</th>
            <th>Order</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="skill in filteredItems" :key="skill.id">
            <td>
              <NuxtLink class="admin-row-title" :to="`/admin/skills/${skill.id}/edit`">{{ skill.name }}</NuxtLink>
              <span v-if="skill.description" class="admin-row-meta">{{ skill.description }}</span>
            </td>
            <td>{{ skill.category }}</td>
            <td>
              <AdminStatusBadge
                :variant="skill.is_published ? 'published' : 'draft'"
                :label="skill.is_published ? 'Published' : 'Draft'"
              />
            </td>
            <td>
              <div class="admin-order-controls">
                <span>{{ skill.sort_order }}</span>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === skill.id || skill.sort_order <= 0" aria-label="Move order earlier" @click="quickPatch(skill, { sort_order: Math.max(0, skill.sort_order - 1) }, 'Order updated.')">-</button>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === skill.id" aria-label="Move order later" @click="quickPatch(skill, { sort_order: skill.sort_order + 1 }, 'Order updated.')">+</button>
              </div>
            </td>
            <td>
              <div class="admin-row-actions">
                <NuxtLink class="admin-btn admin-btn-secondary admin-btn-sm" :to="`/admin/skills/${skill.id}/edit`">Edit</NuxtLink>
                <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" :disabled="busyId === skill.id" @click="quickPatch(skill, { is_published: !skill.is_published }, skill.is_published ? 'Skill hidden.' : 'Skill published.')">
                  {{ skill.is_published ? 'Unpublish' : 'Publish' }}
                </button>
                <button class="admin-btn admin-btn-danger-outline admin-btn-sm" type="button" @click="deleteTarget = skill">Delete</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminConfirmDialog
      :open="Boolean(deleteTarget)"
      title="Delete skill?"
      :message="deleteTarget ? `Delete &quot;${deleteTarget.name}&quot; permanently?` : ''"
      confirm-label="Delete skill"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
