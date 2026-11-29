<script setup>
const props = defineProps({
  items: { type: Array, default: () => [] },
});

const timelineRef = ref(null);
const markerEls = new Map();

const railGeometry = reactive({
  left: 7,
  top: 0,
  height: 0,
  firstY: 0,
  offsets: [],
  measured: false,
});

const activeFlags = ref([]);
const isReducedMotion = ref(false);

let rafId = 0;
let isNearViewport = true;
let scrollBound = false;
let visibilityObserver = null;
let resizeObserver = null;
let reducedMotionQuery = null;

const showTrack = computed(() => props.items.length >= 2 && railGeometry.measured && railGeometry.height > 0);

const railStyle = computed(() => ({
  left: `${railGeometry.left}px`,
  top: `${railGeometry.top}px`,
  height: `${railGeometry.height}px`,
}));

function setMarkerRef(el, index) {
  if (el) {
    markerEls.set(index, el);
  } else {
    markerEls.delete(index);
  }
}

function formatExperiencePeriod(item) {
  const fmt = (raw) => {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(d);
  };
  const start = fmt(item.startDate);
  const end = item.isCurrent ? 'Present' : fmt(item.endDate);
  const parts = [];
  if (start && end) parts.push(`${start} to ${end}`);
  else if (start) parts.push(start);
  else if (item.isCurrent) parts.push('Current');
  if (item.location) parts.push(item.location);
  return parts.join(' · ');
}

function measureGeometry() {
  const container = timelineRef.value;
  const count = props.items.length;
  if (!container || count === 0) {
    railGeometry.measured = false;
    railGeometry.height = 0;
    railGeometry.offsets = [];
    activeFlags.value = [];
    return;
  }

  const containerRect = container.getBoundingClientRect();
  const centersX = [];
  const centersY = [];

  for (let i = 0; i < count; i += 1) {
    const marker = markerEls.get(i);
    if (!marker) continue;
    const mRect = marker.getBoundingClientRect();
    centersX.push((mRect.left - containerRect.left) + (mRect.width / 2));
    centersY.push((mRect.top - containerRect.top) + (mRect.height / 2));
  }

  if (!centersY.length) return;

  const firstY = centersY[0];
  const lastY = centersY[centersY.length - 1];
  const height = Math.max(0, lastY - firstY);

  railGeometry.left = centersX[0];
  railGeometry.top = firstY;
  railGeometry.firstY = firstY;
  railGeometry.height = height;
  railGeometry.offsets = centersY.map((y) => (height > 0 ? (y - firstY) / height : 0));
  railGeometry.measured = true;

  if (activeFlags.value.length !== count) {
    activeFlags.value = Array.from({ length: count }, () => false);
  }
}

function applyScrollProgress() {
  rafId = 0;
  const container = timelineRef.value;
  const count = props.items.length;
  if (!container || !railGeometry.measured || count === 0) return;

  if (isReducedMotion.value) {
    container.style.setProperty('--timeline-progress', '0');
    activeFlags.value = Array.from({ length: count }, () => false);
    return;
  }

  // Single layout read per scroll frame; marker geometry stays cached until resize/content change
  const containerTop = container.getBoundingClientRect().top;
  const referenceY = window.innerHeight * 0.68;
  const firstMarkerViewportY = containerTop + railGeometry.firstY;

  if (count === 1 || railGeometry.height <= 0) {
    const reached = firstMarkerViewportY <= referenceY;
    container.style.setProperty('--timeline-progress', reached ? '1' : '0');
    if (activeFlags.value[0] !== reached) {
      activeFlags.value = [reached];
    }
    return;
  }

  const rawProgress = (referenceY - firstMarkerViewportY) / railGeometry.height;
  const progress = Math.max(0, Math.min(1, rawProgress));
  container.style.setProperty('--timeline-progress', String(progress));

  let changed = false;
  const nextFlags = railGeometry.offsets.map((offset, index) => {
    const active = rawProgress >= -0.002 && (index === 0 ? true : progress >= offset - 0.004);
    if (activeFlags.value[index] !== active) changed = true;
    return active;
  });

  if (changed) {
    activeFlags.value = nextFlags;
  }
}

function scheduleProgressUpdate() {
  if (isReducedMotion.value || !isNearViewport || rafId) return;
  rafId = window.requestAnimationFrame(applyScrollProgress);
}

function bindScrollListener() {
  if (scrollBound || isReducedMotion.value) return;
  window.addEventListener('scroll', scheduleProgressUpdate, { passive: true });
  scrollBound = true;
}

function unbindScrollListener() {
  if (!scrollBound) return;
  window.removeEventListener('scroll', scheduleProgressUpdate);
  scrollBound = false;
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function handleResize() {
  measureGeometry();
  applyScrollProgress();
}

function handleReducedMotionChange(event) {
  isReducedMotion.value = Boolean(event.matches);
  if (isReducedMotion.value) {
    unbindScrollListener();
  } else if (isNearViewport) {
    bindScrollListener();
  }
  measureGeometry();
  applyScrollProgress();
}

watch(
  () => props.items,
  async () => {
    await nextTick();
    measureGeometry();
    applyScrollProgress();
  },
  { deep: true },
);

onMounted(async () => {
  if (typeof window === 'undefined') return;

  reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  isReducedMotion.value = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener?.('change', handleReducedMotionChange);

  await nextTick();
  measureGeometry();
  applyScrollProgress();

  window.addEventListener('resize', handleResize, { passive: true });

  if ('ResizeObserver' in window && timelineRef.value) {
    resizeObserver = new ResizeObserver(() => {
      measureGeometry();
      applyScrollProgress();
    });
    resizeObserver.observe(timelineRef.value);
  }

  if ('IntersectionObserver' in window && timelineRef.value) {
    visibilityObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isNearViewport = visible;
        if (visible && !isReducedMotion.value) {
          bindScrollListener();
          applyScrollProgress();
        } else {
          unbindScrollListener();
          // Sync boundary state (0 above or 1 below) when leaving viewport
          applyScrollProgress();
        }
      },
      { rootMargin: '240px 0px 240px 0px', threshold: 0 },
    );
    visibilityObserver.observe(timelineRef.value);
  } else if (!isReducedMotion.value) {
    bindScrollListener();
  }

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      measureGeometry();
      applyScrollProgress();
    });
  }
});

onBeforeUnmount(() => {
  unbindScrollListener();
  window.removeEventListener('resize', handleResize);
  reducedMotionQuery?.removeEventListener?.('change', handleReducedMotionChange);
  visibilityObserver?.disconnect();
  resizeObserver?.disconnect();
  markerEls.clear();
});
</script>

<template>
  <div
    ref="timelineRef"
    class="experience-timeline"
    :class="{ 'is-single': items.length === 1, 'is-reduced-motion': isReducedMotion }"
  >
    <div
      v-if="showTrack"
      class="timeline-rail"
      :style="railStyle"
      aria-hidden="true"
    >
      <span class="timeline-rail-base" />
      <span class="timeline-rail-progress" />
    </div>

    <ol class="experience-list">
      <li
        v-for="(item, index) in items"
        :key="item.id || item.title || index"
        class="experience-item"
        :class="{ 'is-active': Boolean(activeFlags[index]) }"
      >
        <div class="experience-marker-col">
          <span
            :ref="(el) => setMarkerRef(el, index)"
            class="timeline-marker"
            aria-hidden="true"
          >
            <span class="timeline-marker-dot" />
          </span>
          <span class="experience-index">{{ String(index + 1).padStart(2, '0') }}</span>
        </div>

        <div class="experience-content">
          <h3>{{ item.title }}</h3>
          <p v-if="item.organization" class="experience-org">{{ item.organization }}</p>
          <p v-if="formatExperiencePeriod(item)" class="experience-period">{{ formatExperiencePeriod(item) }}</p>
          <p class="experience-desc">{{ item.description }}</p>
        </div>
      </li>
    </ol>
  </div>
</template>
