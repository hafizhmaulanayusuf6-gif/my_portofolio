<script setup>
const props = defineProps({
  certificate: { type: Object, default: null },
});

const emit = defineEmits(['close']);
const closeButton = ref(null);
let previousFocus = null;

function onKeydown(event) {
  if (event.key === 'Escape') emit('close');
}

watch(() => props.certificate, (next) => {
  if (typeof document === 'undefined') return;
  if (next) {
    previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeydown);
    nextTick(() => closeButton.value?.focus());
  } else {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    previousFocus = null;
  }
});

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="certificate"
      class="certificate-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-modal-title"
      @click.self="emit('close')"
    >
      <div class="certificate-modal">
        <div class="certificate-modal-head">
          <div>
            <p class="section-kicker certificate-modal-issuer">{{ certificate.issuer }}</p>
            <h2 id="certificate-modal-title">{{ certificate.title }}</h2>
          </div>
          <button
            ref="closeButton"
            class="certificate-modal-close"
            type="button"
            aria-label="Close certificate preview"
            @click="emit('close')"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
            </svg>
            <span>Close</span>
          </button>
        </div>

        <div class="certificate-modal-media">
          <img
            v-if="certificate.imageUrl"
            :src="certificate.imageUrl"
            :alt="`${certificate.title} certificate preview`"
          >
        </div>

        <div v-if="certificate.credentialUrl || certificate.fileUrl" class="certificate-modal-foot">
          <a
            v-if="certificate.credentialUrl"
            class="button"
            :href="certificate.credentialUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Verify credential
          </a>
          <a
            v-if="certificate.fileUrl"
            class="button button-secondary"
            :href="certificate.fileUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open PDF
          </a>
        </div>
      </div>
    </div>
  </Teleport>
</template>
