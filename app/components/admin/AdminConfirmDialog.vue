<script setup>
const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  message: { type: String, required: true },
  confirmLabel: { type: String, default: 'Delete' },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(['cancel', 'confirm']);
const cancelBtn = ref(null);
let previousFocus = null;

function onKeydown(event) {
  if (event.key === 'Escape' && !props.loading) {
    emit('cancel');
  }
}

watch(() => props.open, (next) => {
  if (typeof document === 'undefined') return;
  if (next) {
    previousFocus = document.activeElement;
    window.addEventListener('keydown', onKeydown);
    nextTick(() => cancelBtn.value?.focus());
  } else {
    window.removeEventListener('keydown', onKeydown);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    previousFocus = null;
  }
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="admin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
      @click.self="!loading && emit('cancel')"
    >
      <div class="admin-modal">
        <h2 id="admin-confirm-title">{{ title }}</h2>
        <p class="admin-modal-message">{{ message }}</p>
        <div class="admin-modal-actions">
          <button
            ref="cancelBtn"
            class="admin-btn admin-btn-secondary"
            type="button"
            :disabled="loading"
            @click="emit('cancel')"
          >
            Cancel
          </button>
          <button
            class="admin-btn admin-btn-danger"
            type="button"
            :disabled="loading"
            @click="emit('confirm')"
          >
            {{ loading ? 'Deleting...' : confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
