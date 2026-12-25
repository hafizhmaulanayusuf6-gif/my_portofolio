<script setup>
import { portfolioData } from '~/data/portfolio.js';

const route = useRoute();
const router = useRouter();
const runtimeConfig = useRuntimeConfig();
const { data, pending, error } = await usePortfolioData();
const { refresh: refreshReveal } = useScrollReveal();
const content = computed(() => data.value || portfolioData);
const activeCategory = ref('all');
const activeProject = ref(null);

const activeTech = computed(() => {
  const raw = route.query.tech;
  return typeof raw === 'string' ? raw.trim() : '';
});

function normalizeTechToken(raw) {
  const clean = String(raw || '')
    .toLowerCase()
    .replace(/\.js$/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (clean === 'html5') return 'html';
  if (clean === 'css3') return 'css';
  if (clean === 'nodejs' || clean === 'nodedotjs') return 'node';
  return clean;
}

function projectMatchesTech(project, queryTech) {
  const target = normalizeTechToken(queryTech);
  if (!target) return true;
  const list = Array.isArray(project.technologies) ? project.technologies : [];
  return list.some((item) => {
    const token = normalizeTechToken(item);
    return token === target || token.includes(target) || target.includes(token);
  });
}

function clearTechFilter() {
  const nextQuery = { ...route.query };
  delete nextQuery.tech;
  router.replace({ query: nextQuery });
}

const publishedProjects = computed(() => (
  (content.value.projects || [])
    .filter((project) => project.published !== false)
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
));

const techFilteredProjects = computed(() => {
  const projects = publishedProjects.value;
  if (!activeTech.value) return projects;
  return projects.filter((project) => projectMatchesTech(project, activeTech.value));
});

const filters = computed(() => {
  const projects = techFilteredProjects.value;
  const categories = [...new Set(projects.map((project) => project.category).filter(Boolean))];
  return [
    { id: 'all', label: 'All projects', count: projects.length },
    ...categories.map((category) => ({
      id: category,
      label: category,
      count: projects.filter((project) => project.category === category).length,
    })),
  ];
});

const filteredProjects = computed(() => {
  const projects = techFilteredProjects.value;
  if (activeCategory.value === 'all') return projects;
  return projects.filter((project) => project.category === activeCategory.value);
});

watch(filters, (nextFilters) => {
  if (!nextFilters.some((filter) => filter.id === activeCategory.value)) {
    activeCategory.value = 'all';
  }
});

watch([activeCategory, activeTech], () => {
  refreshReveal();
});

const siteUrl = String(runtimeConfig.public?.siteUrl || 'https://fizzdev.vercel.app').replace(/\/+$/, '');
const ogImageUrl = `${siteUrl}/og-image.png`;

useSeoMeta({
  title: 'My Projects | Hafizh Maulana Yusuf',
  description: 'A collection of web and mobile projects built by Hafizh Maulana Yusuf.',
  ogTitle: 'My Projects | Hafizh Maulana Yusuf',
  ogDescription: 'A collection of web and mobile projects built by Hafizh Maulana Yusuf.',
  ogType: 'website',
  ogUrl: `${siteUrl}/projects`,
  ogImage: ogImageUrl,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  twitterTitle: 'My Projects | Hafizh Maulana Yusuf',
  twitterDescription: 'A collection of web and mobile projects built by Hafizh Maulana Yusuf.',
  twitterImage: ogImageUrl,
});
</script>

<template>
  <main id="main-content" class="page-main">
    <section class="container projects-intro" aria-labelledby="projects-title">
      <div class="projects-intro-inner">
        <NuxtLink class="back-link" to="/#work">Back to home</NuxtLink>
        <p class="section-kicker">Project archive</p>
        <h1 id="projects-title">My Projects</h1>
        <p>A collection of web and mobile projects I've built, explored, and developed.</p>
      </div>
    </section>

    <section class="container projects-results" aria-label="Project collection">
      <h2 class="visually-hidden">Project list</h2>
      <p v-if="error" class="status-message" role="alert">
        Online portfolio data could not be loaded. Showing the saved project details instead.
      </p>

      <div v-if="activeTech" class="active-tech-banner" role="status">
        <span>Filtered by technology: <strong>{{ activeTech }}</strong></span>
        <button class="active-tech-clear" type="button" @click="clearTechFilter">
          Clear filter
        </button>
      </div>

      <div class="projects-toolbar">
        <div class="project-filters" role="group" aria-label="Filter projects by category">
          <button
            v-for="filter in filters"
            :key="filter.id"
            class="filter-button"
            type="button"
            :aria-pressed="activeCategory === filter.id"
            @click="activeCategory = filter.id"
          >
            <span>{{ filter.label }}</span>
            <span class="filter-count">{{ filter.count }}</span>
          </button>
        </div>
        <p class="projects-count" aria-live="polite">
          Showing {{ filteredProjects.length }} {{ filteredProjects.length === 1 ? 'project' : 'projects' }}
        </p>
      </div>

      <div v-if="pending" class="project-grid" role="status" aria-busy="true" aria-label="Loading projects">
        <div v-for="n in 6" :key="n" class="skeleton-card">
          <div class="skeleton-block skeleton-media-project" />
          <div class="skeleton-card-body">
            <div class="skeleton-block skeleton-line-sm" />
            <div class="skeleton-block skeleton-line-lg" />
            <div class="skeleton-block skeleton-line-md" />
          </div>
        </div>
      </div>
      <div v-else-if="!filteredProjects.length" class="empty-state" role="status">
        <h3>{{ activeTech ? `No published projects tagged with "${activeTech}" yet.` : 'No projects in this category yet.' }}</h3>
        <p>{{ activeTech ? 'Clear the technology filter to browse all published projects.' : 'Choose another category or return to all projects.' }}</p>
        <button
          v-if="activeTech"
          class="button button-secondary empty-state-action"
          type="button"
          @click="clearTechFilter"
        >
          Show all projects
        </button>
        <button
          v-else-if="activeCategory !== 'all'"
          class="button button-secondary empty-state-action"
          type="button"
          @click="activeCategory = 'all'"
        >
          Show all projects
        </button>
      </div>
      <div v-else class="project-grid" aria-live="polite" aria-atomic="false">
        <ProjectsProjectCard
          v-for="(project, projectIndex) in filteredProjects"
          :key="project.id"
          :project="project"
          :eager="projectIndex < 3"
          data-reveal
          :style="{ '--reveal-delay': `${Math.min(projectIndex, 5) * 55}ms` }"
          @select="activeProject = $event"
        />
      </div>
    </section>

    <LazyProjectsProjectModal
      v-if="activeProject"
      :project="activeProject"
      @close="activeProject = null"
    />
  </main>
</template>
