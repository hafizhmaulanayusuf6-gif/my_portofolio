<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Projects | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const toast = useAdminToast();

const { data, pending, error, refresh } = await useAsyncData('admin-projects', () => (
  requestFetch('/api/admin/projects')
));

const search = ref('');
const categoryFilter = ref('all');
const statusFilter = ref('all');
const busyId = ref('');
const deleteTarget = ref(null);
const deleting = ref(false);

const items = computed(() => data.value?.items || []);

const categories = computed(() => [
  ...new Set(items.value.map((item) => item.category).filter(Boolean)),
]);

const filteredItems = computed(() => {
  const query = search.value.trim().toLowerCase();
  return items.value.filter((item) => {
    if (query && !item.title.toLowerCase().includes(query) && !item.slug.toLowerCase().includes(query)) {
      return false;
    }
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) {
      return false;
    }
    if (statusFilter.value === 'published' && !item.is_published) return false;
    if (statusFilter.value === 'draft' && item.is_published) return false;
    return true;
  });
});

function formatDate(value) {
  if (!value) return 'Not set';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}

async function quickPatch(project, patch, successMsg) {
  busyId.value = project.id;
  try {
    await $fetch(`/api/admin/projects/${project.id}`, {
      method: 'PUT',
      body: { quickPatch: true, ...patch },
    });
    toast.success(successMsg);
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not update project.'));
  } finally {
    busyId.value = '';
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await $fetch(`/api/admin/projects/${deleteTarget.value.id}`, { method: 'DELETE' });
    toast.success(`Deleted "${deleteTarget.value.title}" and cleaned up related assets.`);
    deleteTarget.value = null;
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not delete project.'));
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Projects"
      subtitle="Manage public and draft portfolio projects, media assets, and Homepage featured selection."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Projects' }]"
    >
      <template #actions>
        <NuxtLink class="admin-btn" to="/admin/projects/new">Add project</NuxtLink>
      </template>
    </AdminPageHeader>

    <div v-if="error" class="admin-alert admin-alert-error" role="alert">
      <p>{{ extractApiError(error, 'Could not load projects.') }}</p>
      <div class="admin-empty-actions">
        <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" @click="refresh">Retry</button>
      </div>
    </div>

    <div class="admin-toolbar">
      <label class="visually-hidden" for="project-search">Search projects by title</label>
      <input
        id="project-search"
        v-model="search"
        class="admin-input admin-search-input"
        type="search"
        placeholder="Search projects by title..."
      >

      <label class="visually-hidden" for="project-category-filter">Filter by category</label>
      <select id="project-category-filter" v-model="categoryFilter" class="admin-select" style="width: auto;">
        <option value="all">All categories</option>
        <option v-for="cat in categories" :key="cat" :value="cat">{{ cat }}</option>
      </select>

      <label class="visually-hidden" for="project-status-filter">Filter by publication status</label>
      <select id="project-status-filter" v-model="statusFilter" class="admin-select" style="width: auto;">
        <option value="all">All statuses</option>
        <option value="published">Published</option>
        <option value="draft">Draft</option>
      </select>
    </div>

    <p v-if="pending" role="status">Loading projects...</p>

    <div v-else-if="!filteredItems.length" class="admin-empty">
      <h2>{{ items.length ? 'No matching projects.' : 'No projects yet.' }}</h2>
      <p>{{ items.length ? 'Adjust your search or filter settings.' : 'Create your first project or run the initial seed migration.' }}</p>
      <div class="admin-empty-actions">
        <NuxtLink class="admin-btn admin-btn-sm" to="/admin/projects/new">Add project</NuxtLink>
      </div>
    </div>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Cover</th>
            <th>Project</th>
            <th>Category</th>
            <th>Stage</th>
            <th>Visibility</th>
            <th>Order</th>
            <th>Updated</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="project in filteredItems" :key="project.id">
            <td>
              <img
                v-if="project.coverPreviewUrl"
                class="admin-row-thumb"
                :src="project.coverPreviewUrl"
                :alt="`${project.title} cover`"
                width="64"
                height="40"
              >
              <span v-else class="admin-row-thumb-empty">None</span>
            </td>
            <td>
              <NuxtLink class="admin-row-title" :to="`/admin/projects/${project.id}/edit`">
                {{ project.title }}
              </NuxtLink>
              <span class="admin-row-meta">/{{ project.slug }}</span>
            </td>
            <td>{{ project.category }}</td>
            <td>{{ project.project_status || 'Standard' }}</td>
            <td>
              <div class="admin-row-actions">
                <AdminStatusBadge
                  :variant="project.is_published ? 'published' : 'draft'"
                  :label="project.is_published ? 'Published' : 'Draft'"
                />
                <AdminStatusBadge
                  v-if="project.is_featured"
                  variant="featured"
                  label="Featured"
                />
              </div>
            </td>
            <td>
              <div class="admin-order-controls">
                <span>{{ project.sort_order }}</span>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === project.id || project.sort_order <= 0"
                  aria-label="Move order earlier"
                  @click="quickPatch(project, { sort_order: Math.max(0, project.sort_order - 1) }, 'Order updated.')"
                >
                  -
                </button>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === project.id"
                  aria-label="Move order later"
                  @click="quickPatch(project, { sort_order: project.sort_order + 1 }, 'Order updated.')"
                >
                  +
                </button>
              </div>
            </td>
            <td>{{ formatDate(project.updated_at) }}</td>
            <td>
              <div class="admin-row-actions">
                <NuxtLink class="admin-btn admin-btn-secondary admin-btn-sm" :to="`/admin/projects/${project.id}/edit`">
                  Edit
                </NuxtLink>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === project.id"
                  @click="quickPatch(project, { is_published: !project.is_published }, project.is_published ? 'Project moved to Draft.' : 'Project published.')"
                >
                  {{ project.is_published ? 'Unpublish' : 'Publish' }}
                </button>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === project.id"
                  @click="quickPatch(project, { is_featured: !project.is_featured }, project.is_featured ? 'Removed from Featured.' : 'Marked as Featured.')"
                >
                  {{ project.is_featured ? 'Unfeature' : 'Feature' }}
                </button>
                <button
                  class="admin-btn admin-btn-danger-outline admin-btn-sm"
                  type="button"
                  @click="deleteTarget = project"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminConfirmDialog
      :open="Boolean(deleteTarget)"
      title="Delete project?"
      :message="deleteTarget ? `Delete &quot;${deleteTarget.title}&quot;? This also removes its linked gallery rows and cleans up uploaded cover/gallery files from Supabase Storage.` : ''"
      confirm-label="Delete project"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
