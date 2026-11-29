<script setup>
import { TECH_ICONS } from '~/utils/techIcons.js';

const props = defineProps({
  name: { type: String, default: '' },
  label: { type: String, required: true },
  iconUrl: { type: String, default: '' },
  color: { type: String, default: '' },
  eager: { type: Boolean, default: false },
  decorative: { type: Boolean, default: false },
});

const imageFailed = ref(false);
const normalizedName = computed(() => String(props.name || '').trim().toLowerCase());
const entry = computed(() => TECH_ICONS[normalizedName.value] || null);
const icon = computed(() => entry.value?.icon || null);
const brandColor = computed(() => props.color || (icon.value ? `#${icon.value.hex}` : ''));
const iconSource = computed(() => (normalizedName.value ? 'catalog' : 'custom'));

// Classify dark brand hexes so Dark Mode keeps near-black brands crisp without washing out saturated dark brands (e.g. Insomnia, Pusher)
const brandTone = computed(() => {
  const hex = String(brandColor.value || '').trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return 'standard';
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const saturation = max === 0 ? 0 : (max - min) / max;
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

  if (lum < 0.05 && saturation < 0.18) return 'dark-neutral';
  if (lum < 0.08 && saturation >= 0.18) return 'dark-brand';
  return 'standard';
});

watch(() => props.iconUrl, () => {
  imageFailed.value = false;
});
</script>

<template>
  <!-- Priority 1: Valid stored SVG / asset from Supabase Storage -->
  <img
    v-if="iconUrl && !imageFailed"
    class="tech-icon tech-icon-img"
    :src="iconUrl"
    :alt="decorative ? '' : `${label} icon`"
    :aria-hidden="decorative ? 'true' : undefined"
    :data-icon="normalizedName || undefined"
    :data-icon-source="iconSource"
    :data-brand-tone="brandTone"
    :style="brandColor ? { '--brand-color': brandColor } : undefined"
    width="20"
    height="20"
    :loading="eager ? 'eager' : 'lazy'"
    decoding="async"
    @error="imageFailed = true"
  >

  <!-- Priority 2: Existing local Simple Icons fallback registry for legacy records -->
  <svg
    v-else-if="icon"
    class="tech-icon"
    :data-icon="normalizedName"
    :data-brand-tone="brandTone"
    :style="brandColor ? { '--brand-color': brandColor } : undefined"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="icon.path" fill="currentColor" />
  </svg>

  <!-- Priority 3: Neutral generic vector fallback when neither stored SVG nor catalog mark exists -->
  <svg
    v-else
    class="tech-icon tech-icon-fallback"
    :data-brand-tone="brandTone"
    :style="brandColor ? { '--brand-color': brandColor } : undefined"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.2 6l-2.4 12"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
