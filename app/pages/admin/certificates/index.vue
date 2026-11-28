<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Certificates | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const toast = useAdminToast();

const { data, pending, error, refresh } = await useAsyncData('admin-certificates', () => (
  requestFetch('/api/admin/certificates')
));

const search = ref('');
const issuerFilter = ref('all');
const statusFilter = ref('all');
const busyId = ref('');
const deleteTarget = ref(null);
const deleting = ref(false);

const items = computed(() => data.value?.items || []);
const issuers = computed(() => [...new Set(items.value.map((item) => item.issuer).filter(Boolean))]);

const filteredItems = computed(() => {
  const query = search.value.trim().toLowerCase();
  return items.value.filter((item) => {
    if (query && !item.title.toLowerCase().includes(query) && !item.issuer.toLowerCase().includes(query)) {
      return false;
    }
    if (issuerFilter.value !== 'all' && item.issuer !== issuerFilter.value) return false;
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
    : new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(d);
}

async function quickPatch(cert, patch, successMsg) {
  busyId.value = cert.id;
  try {
    await $fetch(`/api/admin/certificates/${cert.id}`, {
      method: 'PUT',
      body: { quickPatch: true, ...patch },
    });
    toast.success(successMsg);
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not update certificate.'));
  } finally {
    busyId.value = '';
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await $fetch(`/api/admin/certificates/${deleteTarget.value.id}`, { method: 'DELETE' });
    toast.success(`Deleted "${deleteTarget.value.title}" and removed associated Storage files.`);
    deleteTarget.value = null;
    await refresh();
  } catch (err) {
    toast.error(extractApiError(err, 'Could not delete certificate.'));
  } finally {
    deleting.value = false;
  }
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Certificates"
      subtitle="Upload genuine course completions and credentials as Draft or Published."
      :breadcrumbs="[{ label: 'Admin', to: '/admin' }, { label: 'Certificates' }]"
    >
      <template #actions>
        <NuxtLink class="admin-btn" to="/admin/certificates/new">Add certificate</NuxtLink>
      </template>
    </AdminPageHeader>

    <div v-if="error" class="admin-alert admin-alert-error" role="alert">
      <p>{{ extractApiError(error, 'Could not load certificates.') }}</p>
      <div class="admin-empty-actions">
        <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" @click="refresh">Retry</button>
      </div>
    </div>

    <div class="admin-toolbar">
      <label class="visually-hidden" for="cert-search">Search certificates</label>
      <input
        id="cert-search"
        v-model="search"
        class="admin-input admin-search-input"
        type="search"
        placeholder="Search by certificate title..."
      >

      <label class="visually-hidden" for="cert-issuer-filter">Filter by issuer</label>
      <select id="cert-issuer-filter" v-model="issuerFilter" class="admin-select" style="width: auto;">
        <option value="all">All issuers</option>
        <option v-for="issuer in issuers" :key="issuer" :value="issuer">{{ issuer }}</option>
      </select>

      <label class="visually-hidden" for="cert-status-filter">Filter by status</label>
      <select id="cert-status-filter" v-model="statusFilter" class="admin-select" style="width: auto;">
        <option value="all">All statuses</option>
        <option value="published">Published</option>
        <option value="draft">Draft</option>
      </select>
    </div>

    <p v-if="pending" role="status">Loading certificates...</p>

    <div v-else-if="!filteredItems.length" class="admin-empty">
      <h2>{{ items.length ? 'No matching certificates.' : 'No certificates added yet.' }}</h2>
      <p>
        {{ items.length ? 'Try another search or filter.' : 'When you are ready, upload your first genuine certificate image or PDF.' }}
      </p>
      <div class="admin-empty-actions">
        <NuxtLink class="admin-btn admin-btn-sm" to="/admin/certificates/new">Add certificate</NuxtLink>
      </div>
    </div>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Preview</th>
            <th>Certificate</th>
            <th>Issuer</th>
            <th>Issued</th>
            <th>File</th>
            <th>Status</th>
            <th>Order</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="cert in filteredItems" :key="cert.id">
            <td>
              <img
                v-if="cert.imagePreviewUrl"
                class="admin-row-thumb"
                :src="cert.imagePreviewUrl"
                :alt="`${cert.title} preview`"
                width="64"
                height="40"
              >
              <span v-else class="admin-row-thumb-empty">{{ cert.document_type === 'pdf' ? 'PDF' : 'None' }}</span>
            </td>
            <td>
              <NuxtLink class="admin-row-title" :to="`/admin/certificates/${cert.id}/edit`">
                {{ cert.title }}
              </NuxtLink>
              <span class="admin-row-meta">{{ cert.credential_id || `/${cert.slug}` }}</span>
            </td>
            <td>{{ cert.issuer }}</td>
            <td>{{ formatDate(cert.issue_date) }}</td>
            <td>{{ cert.document_path ? (cert.image_path ? 'Image + PDF' : 'PDF') : (cert.image_path ? 'Image' : 'None') }}</td>
            <td>
              <div class="admin-row-actions">
                <AdminStatusBadge
                  :variant="cert.is_published ? 'published' : 'draft'"
                  :label="cert.is_published ? 'Published' : 'Draft'"
                />
                <AdminStatusBadge v-if="cert.is_featured" variant="featured" label="Featured" />
              </div>
            </td>
            <td>
              <div class="admin-order-controls">
                <span>{{ cert.sort_order }}</span>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === cert.id || cert.sort_order <= 0"
                  aria-label="Move order earlier"
                  @click="quickPatch(cert, { sort_order: Math.max(0, cert.sort_order - 1) }, 'Order updated.')"
                >
                  -
                </button>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === cert.id"
                  aria-label="Move order later"
                  @click="quickPatch(cert, { sort_order: cert.sort_order + 1 }, 'Order updated.')"
                >
                  +
                </button>
              </div>
            </td>
            <td>
              <div class="admin-row-actions">
                <NuxtLink class="admin-btn admin-btn-secondary admin-btn-sm" :to="`/admin/certificates/${cert.id}/edit`">
                  Edit
                </NuxtLink>
                <button
                  class="admin-btn admin-btn-secondary admin-btn-sm"
                  type="button"
                  :disabled="busyId === cert.id"
                  @click="quickPatch(cert, { is_published: !cert.is_published }, cert.is_published ? 'Certificate moved to Draft.' : 'Certificate published.')"
                >
                  {{ cert.is_published ? 'Unpublish' : 'Publish' }}
                </button>
                <button
                  class="admin-btn admin-btn-danger-outline admin-btn-sm"
                  type="button"
                  @click="deleteTarget = cert"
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
      title="Delete certificate?"
      :message="deleteTarget ? `Delete &quot;${deleteTarget.title}&quot;? Associated uploaded image and PDF files will also be removed from Storage.` : ''"
      confirm-label="Delete certificate"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
