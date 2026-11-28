<script setup>
const colorMode = useColorMode();
const isHydrated = ref(false);

onMounted(() => {
  isHydrated.value = true;
});

const isDark = computed(() => (
  isHydrated.value && !colorMode.unknown && colorMode.value === 'dark'
));

const toggleLabel = computed(() => (
  isDark.value ? 'Switch to light mode' : 'Switch to dark mode'
));

function toggleTheme() {
  colorMode.preference = isDark.value ? 'light' : 'dark';
}
</script>

<template>
  <button
    class="theme-toggle"
    type="button"
    :aria-label="toggleLabel"
    :title="toggleLabel"
    :aria-pressed="isDark"
    @click="toggleTheme"
  >
    <span class="theme-toggle-icon" :class="{ 'is-dark': isDark }" aria-hidden="true">
      <svg v-if="isDark" viewBox="0 0 24 24" fill="none">
        <path
          d="M20.2 14.2A8.5 8.5 0 0 1 9.8 3.8a8.5 8.5 0 1 0 10.4 10.4Z"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <svg v-else viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.9" />
        <path
          d="M12 2.75v2.1M12 19.15v2.1M4.75 12h-2.1M21.35 12h-2.1M6.34 6.34 4.86 4.86M19.14 19.14l-1.48-1.48M17.66 6.34l1.48-1.48M4.86 19.14l1.48-1.48"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
        />
      </svg>
    </span>
  </button>
</template>
