<script setup>
import { portfolioData } from '~/data/portfolio.js';

const { data, pending, error } = await usePortfolioData();
useScrollReveal();
const content = computed(() => data.value || portfolioData);
const activeCategory = ref('all');

const publishedProjects = computed(() => (
  (content.value.projects || [])
    .filter((project) => project.published !== false)
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
));

const filters = computed(() => {
  const projects = publishedProjects.value;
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
  const projects = publishedProjects.value;
  if (activeCategory.value === 'all') return projects;
  return projects.filter((project) => project.category === activeCategory.value);
});

watch(filters, (nextFilters) => {
  if (!nextFilters.some((filter) => filter.id === activeCategory.value)) {
    activeCategory.value = 'all';
  }
});

useSeoMeta({
  title: 'My Projects | Hafizh Maulana Yusuf',
  description: 'A collection of web and mobile projects built by Hafizh Maulana Yusuf.',
  ogTitle: 'My Projects | Hafizh Maulana Yusuf',
  ogDescription: 'A collection of web and mobile projects built by Hafizh Maulana Yusuf.',
  ogType: 'website',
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

      <p v-if="pending" role="status" class="status-message">Loading projects...</p>
      <div v-else-if="!filteredProjects.length" class="empty-state" role="status">
        <h3>No projects in this category yet.</h3>
        <p>Choose another category or return to all projects.</p>
        <button
          v-if="activeCategory !== 'all'"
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
        />
      </div>
    </section>
  </main>
</template>
