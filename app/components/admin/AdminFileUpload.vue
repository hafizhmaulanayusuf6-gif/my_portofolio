<script setup>
import { convertImageToWebp, formatByteSize } from '~/utils/imageToWebp.js';

const props = defineProps({
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  folder: { type: String, required: true },
  slug: { type: String, default: 'item' },
  prefix: { type: String, default: 'file' },
  kind: { type: String, default: 'image' }, // 'image' | 'pdf'
  preset: { type: String, default: 'default' }, // 'project' | 'certificate' | 'default'
  multiple: { type: Boolean, default: false },
  isPublished: { type: Boolean, default: false },
  modelValue: { type: [String, Array, null], default: null },
  previewUrl: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue', 'update:previewUrl', 'uploaded']);

const inputRef = ref(null);
const uploading = ref(false);
const statusPhase = ref(''); // '' | 'converting' | 'uploading'
const errorMessage = ref('');
const statusMessage = ref('');
const failedOriginalFile = ref(null);
const localPreview = ref(props.previewUrl || '');

watch(() => props.previewUrl, (next) => {
  if (next) localPreview.value = next;
});

watch(() => props.modelValue, (next) => {
  if (!props.multiple && !next) {
    localPreview.value = '';
    statusMessage.value = '';
  }
});

const acceptAttr = computed(() => (
  props.kind === 'pdf'
    ? 'application/pdf,.pdf'
    : 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'
));

const maxBytes = computed(() => (props.kind === 'pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024));
const maxLabel = computed(() => (
  props.kind === 'pdf'
    ? 'PDF up to 10 MB'
    : 'JPG, PNG, or WEBP (auto-converted to WebP, max 5 MB)'
));

const galleryItems = computed(() => (
  props.multiple && Array.isArray(props.modelValue) ? props.modelValue : []
));

const busyLabel = computed(() => {
  if (statusPhase.value === 'converting') return 'Converting to WebP...';
  if (statusPhase.value === 'uploading') return props.kind === 'pdf' ? 'Uploading PDF...' : 'Uploading WebP...';
  return '';
});

function validatePdfFile(file) {
  if (file.type !== 'application/pdf') {
    return 'Only PDF files are accepted.';
  }
  if (file.size > maxBytes.value) {
    return 'File exceeds the 10 MB size limit.';
  }
  return '';
}

async function prepareAndUploadSingleFile(file) {
  let fileToUpload = file;
  let conversionInfo = null;

  if (props.kind === 'pdf') {
    const validationError = validatePdfFile(file);
    if (validationError) throw new Error(validationError);
  } else {
    statusPhase.value = 'converting';
    conversionInfo = await convertImageToWebp(file, { preset: props.preset });
    fileToUpload = conversionInfo.file;
  }

  statusPhase.value = 'uploading';
  const formData = new FormData();
  formData.append('file', fileToUpload);
  formData.append('folder', props.folder);
  formData.append('slug', props.slug || 'item');
  formData.append('prefix', props.prefix);
  formData.append('kind', props.kind);
  formData.append('isPublished', props.isPublished ? 'true' : 'false');

  const res = await $fetch('/api/admin/storage/upload', {
    method: 'POST',
    body: formData,
  });

  return { res, conversionInfo, originalName: file.name };
}

async function processFiles(files) {
  if (!files.length) return;

  const wasReplacing = !props.multiple && Boolean(props.modelValue);
  errorMessage.value = '';
  statusMessage.value = '';
  failedOriginalFile.value = null;
  uploading.value = true;

  try {
    if (props.multiple) {
      const next = [...galleryItems.value];
      let totalOutputBytes = 0;
      for (const file of files) {
        const { res, conversionInfo } = await prepareAndUploadSingleFile(file);
        totalOutputBytes += conversionInfo?.outputSize || res.bytes || file.size;
        next.push({
          storage_path: res.ref,
          alt_text: '',
          previewUrl: res.previewUrl,
          sort_order: next.length + 1,
          metaText: conversionInfo
            ? `${conversionInfo.originalName} -> WebP (${formatByteSize(conversionInfo.outputSize)}, ${conversionInfo.width}x${conversionInfo.height})`
            : file.name,
        });
      }
      emit('update:modelValue', next);
      emit('uploaded', next);
      statusMessage.value = `Uploaded ${files.length} WebP image${files.length > 1 ? 's' : ''} (${formatByteSize(totalOutputBytes)} total).`;
    } else {
      const sourceFile = files[0];
      const { res, conversionInfo, originalName } = await prepareAndUploadSingleFile(sourceFile);
      localPreview.value = res.previewUrl || '';
      emit('update:modelValue', res.ref);
      emit('update:previewUrl', res.previewUrl || '');
      emit('uploaded', res);

      if (props.kind === 'pdf') {
        const sizeLabel = formatByteSize(res.bytes || sourceFile.size);
        statusMessage.value = wasReplacing
          ? `Replaced PDF with ${originalName} (${sizeLabel}).`
          : `Uploaded PDF: ${originalName} (${sizeLabel}).`;
      } else if (conversionInfo) {
        const prefix = conversionInfo.converted ? 'Converted to WebP' : 'Verified WebP';
        const sizeLabel = formatByteSize(conversionInfo.outputSize);
        const dimLabel = `${conversionInfo.width}x${conversionInfo.height}`;
        const replaceNote = wasReplacing ? ' (replaced previous image)' : '';
        statusMessage.value = `${prefix}: ${sizeLabel} (${dimLabel}) from ${originalName}${replaceNote}.`;
      }
    }
  } catch (err) {
    failedOriginalFile.value = files[0] || null;
    errorMessage.value = extractApiError(err, err?.message || 'Upload failed. Please try again.');
  } finally {
    uploading.value = false;
    statusPhase.value = '';
    if (inputRef.value) inputRef.value.value = '';
  }
}

async function onFileChange(event) {
  const files = Array.from(event.target?.files || []);
  await processFiles(files);
}

async function retryFailedFile() {
  if (!failedOriginalFile.value) return;
  await processFiles([failedOriginalFile.value]);
}

function triggerPicker() {
  inputRef.value?.click();
}

function removeSingle() {
  localPreview.value = '';
  statusMessage.value = '';
  errorMessage.value = '';
  failedOriginalFile.value = null;
  emit('update:modelValue', null);
  emit('update:previewUrl', '');
}

function removeGalleryItem(index) {
  const next = galleryItems.value.filter((_, idx) => idx !== index);
  emit('update:modelValue', next);
}

function moveGalleryItem(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= galleryItems.value.length) return;
  const next = [...galleryItems.value];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  emit('update:modelValue', next);
}

function updateAltText(index, value) {
  const next = galleryItems.value.map((item, idx) => (
    idx === index ? { ...item, alt_text: value } : item
  ));
  emit('update:modelValue', next);
}
</script>

<template>
  <div class="admin-upload">
    <div class="admin-upload-head">
      <label class="admin-label">{{ label }}</label>
      <span class="admin-field-hint">{{ hint || maxLabel }}</span>
    </div>

    <input
      ref="inputRef"
      class="visually-hidden"
      type="file"
      :accept="acceptAttr"
      :multiple="multiple"
      :disabled="uploading"
      @change="onFileChange"
    >

    <!-- Single file preview -->
    <template v-if="!multiple">
      <div v-if="modelValue" class="admin-upload-preview">
        <img
          v-if="kind === 'image' && (localPreview || String(modelValue).startsWith('/'))"
          class="admin-upload-thumb"
          :src="localPreview || modelValue"
          :alt="`${label} preview`"
          width="320"
          height="180"
        >
        <div v-else class="admin-upload-doc">
          <span class="admin-badge admin-badge-neutral">{{ kind === 'pdf' ? 'PDF' : 'FILE' }}</span>
          <a
            v-if="localPreview"
            class="admin-inline-link"
            :href="localPreview"
            target="_blank"
            rel="noopener noreferrer"
          >
            Preview uploaded file
          </a>
          <span v-else class="admin-mono-path">{{ modelValue }}</span>
        </div>

        <div class="admin-upload-actions">
          <button
            class="admin-btn admin-btn-secondary admin-btn-sm"
            type="button"
            :disabled="uploading"
            @click="triggerPicker"
          >
            {{ uploading ? busyLabel : 'Replace' }}
          </button>
          <button
            class="admin-btn admin-btn-ghost admin-btn-sm"
            type="button"
            :disabled="uploading"
            @click="removeSingle"
          >
            Remove
          </button>
        </div>
      </div>

      <div v-else class="admin-upload-drop">
        <button
          class="admin-btn admin-btn-secondary"
          type="button"
          :disabled="uploading"
          @click="triggerPicker"
        >
          {{ uploading ? busyLabel : `Upload ${kind === 'pdf' ? 'PDF' : 'image'}` }}
        </button>
        <p class="admin-field-hint">{{ maxLabel }}</p>
      </div>
    </template>

    <!-- Multi-image gallery -->
    <template v-else>
      <div class="admin-gallery-list">
        <div
          v-for="(item, index) in galleryItems"
          :key="`${item.storage_path}-${index}`"
          class="admin-gallery-item"
        >
          <img
            v-if="item.previewUrl || String(item.storage_path).startsWith('/')"
            class="admin-gallery-thumb"
            :src="item.previewUrl || item.storage_path"
            :alt="item.alt_text || `Gallery image ${index + 1}`"
            width="160"
            height="100"
          >
          <div class="admin-gallery-meta">
            <p v-if="item.metaText" class="admin-field-hint">{{ item.metaText }}</p>
            <label class="admin-label-sm" :for="`gallery-alt-${index}`">Alt text</label>
            <input
              :id="`gallery-alt-${index}`"
              class="admin-input"
              type="text"
              :value="item.alt_text"
              placeholder="Describe this screenshot"
              @input="updateAltText(index, $event.target.value)"
            >
            <div class="admin-gallery-controls">
              <button
                class="admin-btn admin-btn-secondary admin-btn-sm"
                type="button"
                :disabled="index === 0"
                @click="moveGalleryItem(index, -1)"
              >
                Move up
              </button>
              <button
                class="admin-btn admin-btn-secondary admin-btn-sm"
                type="button"
                :disabled="index === galleryItems.length - 1"
                @click="moveGalleryItem(index, 1)"
              >
                Move down
              </button>
              <button
                class="admin-btn admin-btn-ghost admin-btn-sm"
                type="button"
                @click="removeGalleryItem(index)"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="admin-upload-drop">
        <button
          class="admin-btn admin-btn-secondary"
          type="button"
          :disabled="uploading"
          @click="triggerPicker"
        >
          {{ uploading ? busyLabel : 'Add gallery images' }}
        </button>
        <p class="admin-field-hint">{{ maxLabel }}. Upload one or more screenshots.</p>
      </div>
    </template>

    <p v-if="uploading && busyLabel" class="admin-upload-status" role="status">{{ busyLabel }}</p>
    <p v-else-if="statusMessage" class="admin-upload-status is-success" role="status">{{ statusMessage }}</p>

    <div v-if="errorMessage" class="admin-upload-error-row" role="alert">
      <p class="admin-field-error">{{ errorMessage }}</p>
      <button
        v-if="failedOriginalFile"
        class="admin-btn admin-btn-secondary admin-btn-sm"
        type="button"
        :disabled="uploading"
        @click="retryFailedFile"
      >
        Retry {{ failedOriginalFile.name }}
      </button>
    </div>
  </div>
</template>
