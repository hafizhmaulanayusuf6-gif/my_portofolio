<script setup>
import { safeExternalUrl } from '~/utils/safeUrl.js';

const props = defineProps({
  certificate: { type: Object, default: null },
});

const emit = defineEmits(['close']);
const dialogRef = ref(null);
const closeButton = ref(null);
const imageRef = ref(null);
const imageLoaded = ref(false);
let previousFocus = null;

const safeImageUrl = computed(() => safeExternalUrl(props.certificate?.imageUrl || ''));
const safeCredentialUrl = computed(() => safeExternalUrl(props.certificate?.credentialUrl || ''));
const safeFileUrl = computed(() => safeExternalUrl(props.certificate?.fileUrl || ''));

function syncLoadedState() {
  const img = imageRef.value;
  if (img && img.complete && img.naturalWidth > 0) {
    imageLoaded.value = true;
  }
}

function trapFocus(event) {
  const root = dialogRef.value;
  if (!root) return;
  const focusables = Array.from(
    root.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    emit('close');
    return;
  }
  if (event.key === 'Tab') {
    trapFocus(event);
  }
}

watch(() => props.certificate, (next) => {
  imageLoaded.value = false;
  if (typeof document === 'undefined') return;
  if (next) {
    previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeydown);
    nextTick(() => {
      closeButton.value?.focus();
      syncLoadedState();
    });
  } else {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    previousFocus = null;
  }
}, { immediate: true });

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="certificate"
        class="certificate-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="certificate-modal-title"
        @click.self="emit('close')"
      >
        <div ref="dialogRef" class="certificate-modal">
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
            <div v-if="safeImageUrl" class="certificate-modal-image-frame media-skeleton" :class="{ 'is-loaded': imageLoaded }">
              <img
                ref="imageRef"
                :src="safeImageUrl"
                :alt="`${certificate.title} certificate preview`"
                width="1200"
                height="848"
                decoding="async"
                @load="imageLoaded = true"
              >
            </div>
          </div>

          <div v-if="safeCredentialUrl || safeFileUrl" class="certificate-modal-foot">
            <a
              v-if="safeCredentialUrl"
              class="button"
              :href="safeCredentialUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              Verify credential
            </a>
            <a
              v-if="safeFileUrl"
              class="button button-secondary"
              :href="safeFileUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open PDF
            </a>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
