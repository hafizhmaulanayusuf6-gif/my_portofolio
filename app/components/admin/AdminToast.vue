<script setup>
const { toasts, remove } = useAdminToast();
</script>

<template>
  <div class="admin-toast-region" role="region" aria-label="Notifications" aria-live="polite">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="admin-toast"
      :class="`admin-toast-${toast.tone}`"
      :role="toast.tone === 'error' ? 'alert' : 'status'"
    >
      <p class="admin-toast-text">{{ toast.message }}</p>
      <button
        class="admin-toast-close"
        type="button"
        aria-label="Dismiss notification"
        @click="remove(toast.id)"
      >
        Close
      </button>
    </div>
  </div>
</template>
