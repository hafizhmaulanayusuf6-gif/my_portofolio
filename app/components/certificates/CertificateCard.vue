<script setup>
import { safeExternalUrl } from '~/utils/safeUrl.js';

const props = defineProps({
  certificate: { type: Object, required: true },
});

const emit = defineEmits(['preview']);
const imageRef = ref(null);
const imageLoaded = ref(false);
const imageFailed = ref(false);

const safeImageUrl = computed(() => safeExternalUrl(props.certificate.imageUrl || ''));
const safeFileUrl = computed(() => safeExternalUrl(props.certificate.fileUrl || ''));
const safeCredentialUrl = computed(() => safeExternalUrl(props.certificate.credentialUrl || ''));

const hasImage = computed(() => Boolean(safeImageUrl.value) && !imageFailed.value);
const isPdf = computed(() => props.certificate.fileType === 'pdf' && Boolean(safeFileUrl.value));

const formattedDate = computed(() => {
  if (!props.certificate.issueDate) return '';
  const date = new Date(props.certificate.issueDate);
  if (Number.isNaN(date.getTime())) return props.certificate.issueDate;
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date);
});

function syncLoadedState() {
  const img = imageRef.value;
  if (img && img.complete && img.naturalWidth > 0) {
    imageLoaded.value = true;
  }
}

watch(safeImageUrl, () => {
  imageFailed.value = false;
  imageLoaded.value = false;
  nextTick(syncLoadedState);
});

onMounted(syncLoadedState);
</script>

<template>
  <article class="certificate-card">
    <div class="certificate-preview-wrap" :class="{ 'media-skeleton': hasImage, 'is-loaded': imageLoaded }">
      <button
        v-if="hasImage"
        class="certificate-preview-trigger"
        type="button"
        :aria-label="`View full certificate image for ${certificate.title}`"
        @click="emit('preview', certificate)"
      >
        <img
          ref="imageRef"
          class="certificate-image"
          :src="safeImageUrl"
          :alt="`${certificate.title} certificate issued by ${certificate.issuer}`"
          width="1200"
          height="848"
          loading="lazy"
          decoding="async"
          @load="imageLoaded = true"
          @error="imageFailed = true"
        >
      </button>
      <div v-else class="certificate-doc-placeholder" aria-hidden="true">
        <span class="certificate-doc-badge">{{ isPdf ? 'PDF' : 'CERT' }}</span>
        <span class="certificate-doc-issuer">{{ certificate.issuer }}</span>
      </div>
    </div>

    <div class="certificate-card-body">
      <div class="certificate-meta">
        <p class="project-category">{{ certificate.issuer }}</p>
        <time v-if="formattedDate" class="certificate-date" :datetime="certificate.issueDate">{{ formattedDate }}</time>
      </div>
      <h3>{{ certificate.title }}</h3>
      <p v-if="certificate.description" class="certificate-description">{{ certificate.description }}</p>
      <p v-if="certificate.credentialId" class="certificate-credential">
        Credential ID: <span>{{ certificate.credentialId }}</span>
      </p>
      <ul v-if="certificate.technologies?.length" class="project-tags" :aria-label="`${certificate.title} topics`">
        <li v-for="tech in certificate.technologies" :key="tech">{{ tech }}</li>
      </ul>

      <div v-if="hasImage || isPdf || safeCredentialUrl" class="project-links">
        <button
          v-if="hasImage"
          class="certificate-action-btn"
          type="button"
          @click="emit('preview', certificate)"
        >
          View certificate
        </button>
        <a
          v-if="isPdf"
          :href="safeFileUrl"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`Open ${certificate.title} PDF document`"
        >
          View PDF
        </a>
        <a
          v-if="safeCredentialUrl"
          :href="safeCredentialUrl"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`Verify ${certificate.title} credential`"
        >
          Verify credential
        </a>
      </div>
    </div>
  </article>
</template>
