<script setup>
import { TECH_ICONS } from '~/utils/techIcons.js';

const props = defineProps({
  name: { type: String, default: '' },
  label: { type: String, required: true },
  iconUrl: { type: String, default: '' },
  color: { type: String, default: '' },
});

const imageFailed = ref(false);
const entry = computed(() => TECH_ICONS[props.name] || null);
const icon = computed(() => entry.value?.icon || null);
const brandColor = computed(() => props.color || (icon.value ? `#${icon.value.hex}` : ''));

watch(() => props.iconUrl, () => {
  imageFailed.value = false;
});
</script>

<template>
  <img
    v-if="iconUrl && !imageFailed"
    class="tech-icon tech-icon-img"
    :src="iconUrl"
    :alt="`${label} icon`"
    width="18"
    height="18"
    loading="lazy"
    decoding="async"
    @error="imageFailed = true"
  >
  <svg
    v-else-if="icon"
    class="tech-icon"
    :data-icon="name"
    :style="brandColor ? { '--brand-color': brandColor } : undefined"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="icon.path" fill="currentColor" />
  </svg>
</template>
