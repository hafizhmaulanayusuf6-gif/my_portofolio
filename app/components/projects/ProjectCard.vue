<script setup>
const props = defineProps({
  project: { type: Object, required: true },
  eager: { type: Boolean, default: false },
});

const imageFailed = ref(false);

const coverSrc = computed(() => props.project.coverImage || props.project.thumbnail || null);
const liveHref = computed(() => props.project.liveUrl || props.project.demoUrl || null);
const showCover = computed(() => Boolean(coverSrc.value) && !imageFailed.value);

const galleryImages = computed(() => {
  if (!Array.isArray(props.project.gallery)) return [];
  return props.project.gallery.filter((src) => Boolean(src) && src !== coverSrc.value);
});

const monogram = computed(() => {
  const words = String(props.project.title || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'PR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
});

watch(coverSrc, () => {
  imageFailed.value = false;
});
</script>

<template>
  <article class="project-card">
    <div class="project-image-wrap">
      <img
        v-if="showCover"
        class="project-image"
        :src="coverSrc"
        :alt="project.imageAlt || `${project.title} project screenshot`"
        :width="project.imageWidth || 1280"
        :height="project.imageHeight || 800"
        :loading="eager ? 'eager' : 'lazy'"
        decoding="async"
        @error="imageFailed = true"
      >
      <div
        v-else
        class="project-placeholder"
        role="img"
        :aria-label="`${project.title} visual preview placeholder`"
      >
        <div class="project-placeholder-top">
          <span class="project-placeholder-mark" aria-hidden="true">{{ monogram }}</span>
          <span class="project-placeholder-category">{{ project.category }}</span>
        </div>
        <div class="project-placeholder-body">
          <p class="project-placeholder-title">{{ project.title }}</p>
          <p class="project-placeholder-note">Screenshot in progress</p>
        </div>
      </div>
      <span v-if="showCover && galleryImages.length" class="project-gallery-count">
        +{{ galleryImages.length }} {{ galleryImages.length === 1 ? 'view' : 'views' }}
      </span>
    </div>

    <div class="project-card-body">
      <div class="project-card-meta">
        <p class="project-category">{{ project.categoryLabel || project.category }}</p>
        <span v-if="project.status" class="project-status">{{ project.status }}</span>
      </div>
      <h3>{{ project.title }}</h3>
      <p class="project-description">{{ project.description }}</p>
      <ul class="project-tags" :aria-label="`${project.title} technologies`">
        <li v-for="technology in project.technologies" :key="technology">{{ technology }}</li>
      </ul>
      <div v-if="project.githubUrl || liveHref" class="project-links">
        <a
          v-if="project.githubUrl"
          :href="project.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`View ${project.title} source code on GitHub`"
        >
          GitHub repository
        </a>
        <a
          v-if="liveHref"
          :href="liveHref"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`Open ${project.title} live demo`"
        >
          Live demo
        </a>
      </div>
    </div>
  </article>
</template>
