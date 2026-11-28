<script setup>
defineProps({
  variant: { type: String, default: 'draft' },
  label: { type: String, required: true },
});
</script>

<template>
  <span class="admin-badge" :class="`admin-badge-${variant}`">{{ label }}</span>
</template>
