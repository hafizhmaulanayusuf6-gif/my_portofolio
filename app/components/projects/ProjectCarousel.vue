<script setup>
const props = defineProps({
  projects: { type: Array, required: true },
});

const emit = defineEmits(['select']);

// Calm reading speed (~52 px/s) kept consistent across viewport widths and project counts
const PIXELS_PER_SECOND = 52;

const primaryGroupRef = ref(null);
const durationSeconds = ref(56);
let resizeObserver = null;

function updateDuration() {
  const width = primaryGroupRef.value?.getBoundingClientRect().width;
  if (!width || width <= 0) return;
  durationSeconds.value = Math.max(18, Number((width / PIXELS_PER_SECOND).toFixed(2)));
}

const trackStyle = computed(() => ({
  '--marquee-duration': `${durationSeconds.value}s`,
}));

watch(() => props.projects.length, () => {
  nextTick(updateDuration);
});

onMounted(() => {
  updateDuration();
  if ('ResizeObserver' in window && primaryGroupRef.value) {
    resizeObserver = new ResizeObserver(updateDuration);
    resizeObserver.observe(primaryGroupRef.value);
  }
  document.fonts?.ready.then(updateDuration);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});
</script>

<template>
  <div
    class="project-marquee"
    role="region"
    aria-label="Featured projects continuous showcase"
  >
    <div class="marquee-viewport">
      <div class="marquee-track" :style="trackStyle">
        <div ref="primaryGroupRef" class="marquee-group">
          <div
            v-for="(project, index) in projects"
            :key="project.id || index"
            class="marquee-item"
          >
            <ProjectsProjectCard :project="project" :eager="index < 2" @select="emit('select', $event)" />
          </div>
        </div>

        <div class="marquee-group" aria-hidden="true" inert>
          <div
            v-for="(project, index) in projects"
            :key="`clone-${project.id || index}`"
            class="marquee-item"
          >
            <ProjectsProjectCard :project="project" :eager="false" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
