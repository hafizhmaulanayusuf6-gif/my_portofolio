<script setup>
import { safeExternalUrl } from '~/utils/safeUrl.js';

const props = defineProps({
  project: { type: Object, default: null },
});

const emit = defineEmits(['close']);
const dialogRef = ref(null);
const closeButton = ref(null);
const activeImageRef = ref(null);
const activeIndex = ref(0);
const imageLoaded = ref(false);
const imageFailed = ref(false);
let previousFocus = null;

const allImages = computed(() => {
  if (!props.project) return [];
  const list = [];
  const cover = safeExternalUrl(props.project.coverImage || props.project.thumbnail || '');
  if (cover) list.push(cover);
  if (Array.isArray(props.project.gallery)) {
    for (const raw of props.project.gallery) {
      const clean = safeExternalUrl(raw);
      if (clean && !list.includes(clean)) list.push(clean);
    }
  }
  return list;
});

const currentImage = computed(() => allImages.value[activeIndex.value] || null);
const safeGithubUrl = computed(() => safeExternalUrl(props.project?.githubUrl || ''));
const safeLiveUrl = computed(() => safeExternalUrl(props.project?.liveUrl || props.project?.demoUrl || ''));
const descriptionText = computed(() => props.project?.fullDescription || props.project?.description || '');

function selectImage(index) {
  if (index < 0 || index >= allImages.value.length) return;
  activeIndex.value = index;
}

function prevImage() {
  if (allImages.value.length < 2) return;
  activeIndex.value = (activeIndex.value - 1 + allImages.value.length) % allImages.value.length;
}

function nextImage() {
  if (allImages.value.length < 2) return;
  activeIndex.value = (activeIndex.value + 1) % allImages.value.length;
}

function syncLoadedState() {
  const img = activeImageRef.value;
  if (img && img.complete && img.naturalWidth > 0) {
    imageLoaded.value = true;
  }
}

function trapFocus(event) {
  const root = dialogRef.value;
  if (!root) return;
  const focusables = Array.from(
    root.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    emit('close');
    return;
  }
  if (event.key === 'Tab') {
    trapFocus(event);
    return;
  }
  if (event.key === 'ArrowLeft') prevImage();
  if (event.key === 'ArrowRight') nextImage();
}

watch(currentImage, () => {
  imageLoaded.value = false;
  imageFailed.value = false;
  nextTick(syncLoadedState);
});

watch(() => props.project, (next) => {
  activeIndex.value = 0;
  imageLoaded.value = false;
  imageFailed.value = false;
  if (typeof document === 'undefined') return;
  if (next) {
    previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeydown);
    nextTick(() => {
      closeButton.value?.focus();
      syncLoadedState();
    });
  } else {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    previousFocus = null;
  }
}, { immediate: true });

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="project"
        class="certificate-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        @click.self="emit('close')"
      >
        <div ref="dialogRef" class="certificate-modal project-modal">
          <div class="certificate-modal-head">
            <div class="project-modal-heading">
              <div class="project-modal-meta">
                <p class="section-kicker certificate-modal-issuer">{{ project.categoryLabel || project.category }}</p>
                <span v-if="project.status" class="project-status">{{ project.status }}</span>
              </div>
              <h2 id="project-modal-title">{{ project.title }}</h2>
            </div>
            <button
              ref="closeButton"
              class="certificate-modal-close"
              type="button"
              aria-label="Close project details"
              @click="emit('close')"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
              </svg>
              <span>Close</span>
            </button>
          </div>

          <div class="project-modal-scroll">
            <div v-if="currentImage && !imageFailed" class="project-modal-stage">
              <div class="project-modal-image-frame media-skeleton" :class="{ 'is-loaded': imageLoaded }">
                <img
                  ref="activeImageRef"
                  :src="currentImage"
                  :alt="`${project.title} preview ${activeIndex + 1} of ${allImages.length}`"
                  :width="project.imageWidth || 1280"
                  :height="project.imageHeight || 800"
                  decoding="async"
                  @load="imageLoaded = true"
                  @error="imageFailed = true"
                >
              </div>

              <div v-if="allImages.length > 1" class="project-gallery-controls">
                <div class="project-gallery-nav">
                  <button
                    class="gallery-nav-btn"
                    type="button"
                    aria-label="Previous screenshot"
                    @click="prevImage"
                  >
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="m14.5 6-6 6 6 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </button>
                  <span class="gallery-counter" aria-live="polite">
                    {{ activeIndex + 1 }} / {{ allImages.length }}
                  </span>
                  <button
                    class="gallery-nav-btn"
                    type="button"
                    aria-label="Next screenshot"
                    @click="nextImage"
                  >
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="m9.5 6 6 6-6 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </button>
                </div>

                <div class="project-gallery-thumbs" role="group" aria-label="Choose screenshot">
                  <button
                    v-for="(src, idx) in allImages"
                    :key="src"
                    class="gallery-thumb-btn"
                    type="button"
                    :aria-pressed="idx === activeIndex"
                    :aria-label="`Show screenshot ${idx + 1}`"
                    @click="selectImage(idx)"
                  >
                    <img :src="src" alt="" width="96" height="60" loading="lazy" decoding="async">
                  </button>
                </div>
              </div>
            </div>

            <div class="project-modal-body">
              <p v-if="descriptionText" class="project-modal-desc">{{ descriptionText }}</p>

              <div v-if="project.technologies?.length" class="project-modal-tech">
                <p class="project-modal-label">Built with</p>
                <div class="project-modal-tags">
                  <NuxtLink
                    v-for="tech in project.technologies"
                    :key="tech"
                    class="project-modal-tag"
                    :to="{ path: '/projects', query: { tech } }"
                    @click="emit('close')"
                  >
                    {{ tech }}
                  </NuxtLink>
                </div>
              </div>
            </div>
          </div>

          <div v-if="safeGithubUrl || safeLiveUrl" class="certificate-modal-foot">
            <a
              v-if="safeLiveUrl"
              class="button"
              :href="safeLiveUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open live demo
            </a>
            <a
              v-if="safeGithubUrl"
              class="button button-secondary"
              :href="safeGithubUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub repository
            </a>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
