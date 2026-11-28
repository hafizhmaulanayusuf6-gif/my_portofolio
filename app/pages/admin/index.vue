<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
});

useSeoMeta({
  title: 'Overview | Portfolio Admin',
  robots: 'noindex, nofollow',
});

const requestFetch = useRequestFetch();
const { data, pending, error, refresh } = await useAsyncData('admin-overview', () => (
  requestFetch('/api/admin/overview')
));

const counts = computed(() => data.value?.counts || {
  projectsTotal: 0,
  projectsPublished: 0,
  projectsDraft: 0,
  certificatesTotal: 0,
  certificatesPublished: 0,
  skillsTotal: 0,
  technologiesTotal: 0,
  experiencesTotal: 0,
});

const recentProjects = computed(() => data.value?.recentProjects || []);
const recentCertificates = computed(() => data.value?.recentCertificates || []);

function formatDate(value) {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
</script>

<template>
  <div>
    <AdminPageHeader
      title="Overview"
      subtitle="Live database counts and recent updates across your portfolio."
      :breadcrumbs="[{ label: 'Admin' }]"
    >
      <template #actions>
        <NuxtLink class="admin-btn" to="/admin/projects/new">Add project</NuxtLink>
      </template>
    </AdminPageHeader>

    <div v-if="error" class="admin-alert admin-alert-error" role="alert">
      <p>{{ extractApiError(error, 'Could not load overview statistics.') }}</p>
      <div class="admin-empty-actions">
        <button class="admin-btn admin-btn-secondary admin-btn-sm" type="button" @click="refresh">
          Retry
        </button>
      </div>
    </div>

    <p v-else-if="pending" role="status">Loading overview statistics...</p>

    <template v-else>
      <section aria-label="Portfolio summary counts" class="admin-stats-grid">
        <div class="admin-stat-card admin-stat-card-accent">
          <p class="admin-stat-label">Projects</p>
          <p class="admin-stat-value">{{ counts.projectsTotal }}</p>
          <p class="admin-stat-sub">{{ counts.projectsPublished }} published, {{ counts.projectsDraft }} draft</p>
        </div>

        <div class="admin-stat-card">
          <p class="admin-stat-label">Certificates</p>
          <p class="admin-stat-value">{{ counts.certificatesTotal }}</p>
          <p class="admin-stat-sub">{{ counts.certificatesPublished }} published</p>
        </div>

        <div class="admin-stat-card">
          <p class="admin-stat-label">Skills &amp; Tech</p>
          <p class="admin-stat-value">{{ counts.skillsTotal + counts.technologiesTotal }}</p>
          <p class="admin-stat-sub">{{ counts.skillsTotal }} skills, {{ counts.technologiesTotal }} technologies</p>
        </div>

        <div class="admin-stat-card">
          <p class="admin-stat-label">Experiences</p>
          <p class="admin-stat-value">{{ counts.experiencesTotal }}</p>
          <p class="admin-stat-sub">Timeline entries</p>
        </div>
      </section>

      <section aria-label="Quick actions" class="admin-quick-actions">
        <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/projects/new">Add Project</NuxtLink>
        <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/certificates/new">Add Certificate</NuxtLink>
        <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/skills/new">Add Skill</NuxtLink>
        <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/technologies/new">Add Technology</NuxtLink>
        <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/experiences/new">Add Experience</NuxtLink>
      </section>

      <div class="admin-two-col">
        <section class="admin-panel" aria-labelledby="recent-projects-title">
          <div class="admin-panel-head">
            <h2 id="recent-projects-title">Recent projects</h2>
            <NuxtLink class="admin-inline-link" to="/admin/projects">Manage all</NuxtLink>
          </div>

          <div v-if="!recentProjects.length" class="admin-empty">
            <h3>No projects in Supabase yet.</h3>
            <p>Run the initial migration or create your first project.</p>
            <div class="admin-empty-actions">
              <NuxtLink class="admin-btn admin-btn-sm" to="/admin/projects/new">Add project</NuxtLink>
            </div>
          </div>

          <div v-else class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="project in recentProjects" :key="project.id">
                  <td>
                    <NuxtLink class="admin-row-title" :to="`/admin/projects/${project.id}/edit`">
                      {{ project.title }}
                    </NuxtLink>
                    <span class="admin-row-meta">{{ project.category }}</span>
                  </td>
                  <td>
                    <AdminStatusBadge
                      :variant="project.is_published ? 'published' : 'draft'"
                      :label="project.is_published ? 'Published' : 'Draft'"
                    />
                  </td>
                  <td>{{ formatDate(project.updated_at) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="admin-panel" aria-labelledby="recent-certificates-title">
          <div class="admin-panel-head">
            <h2 id="recent-certificates-title">Recent certificates</h2>
            <NuxtLink class="admin-inline-link" to="/admin/certificates">Manage all</NuxtLink>
          </div>

          <div v-if="!recentCertificates.length" class="admin-empty">
            <h3>No certificates uploaded yet.</h3>
            <p>Upload a certificate image or PDF when you are ready to publish credentials.</p>
            <div class="admin-empty-actions">
              <NuxtLink class="admin-btn admin-btn-sm" to="/admin/certificates/new">Add certificate</NuxtLink>
            </div>
          </div>

          <div v-else class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Certificate</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="cert in recentCertificates" :key="cert.id">
                  <td>
                    <NuxtLink class="admin-row-title" :to="`/admin/certificates/${cert.id}/edit`">
                      {{ cert.title }}
                    </NuxtLink>
                    <span class="admin-row-meta">{{ cert.issuer }}</span>
                  </td>
                  <td>
                    <AdminStatusBadge
                      :variant="cert.is_published ? 'published' : 'draft'"
                      :label="cert.is_published ? 'Published' : 'Draft'"
                    />
                  </td>
                  <td>{{ formatDate(cert.updated_at) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>
