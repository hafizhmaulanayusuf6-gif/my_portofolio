<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  breadcrumbs: { type: Array, default: () => [] },
});
</script>

<template>
  <div class="admin-page-head">
    <div class="admin-page-head-copy">
      <nav v-if="breadcrumbs.length" class="admin-breadcrumbs" aria-label="Breadcrumb">
        <ol>
          <li v-for="(crumb, index) in breadcrumbs" :key="crumb.label">
            <NuxtLink v-if="crumb.to && index < breadcrumbs.length - 1" :to="crumb.to">{{ crumb.label }}</NuxtLink>
            <span v-else aria-current="page">{{ crumb.label }}</span>
          </li>
        </ol>
      </nav>
      <h1>{{ title }}</h1>
      <p v-if="subtitle" class="admin-page-subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="admin-page-head-actions">
      <slot name="actions" />
    </div>
  </div>
</template>
