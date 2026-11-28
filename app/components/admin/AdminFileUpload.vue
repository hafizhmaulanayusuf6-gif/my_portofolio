<script setup>
const props = defineProps({
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  folder: { type: String, required: true },
  slug: { type: String, default: 'item' },
  prefix: { type: String, default: 'file' },
  kind: { type: String, default: 'image' }, // 'image' | 'pdf'
  multiple: { type: Boolean, default: false },
  isPublished: { type: Boolean, default: false },
  modelValue: { type: [String, Array, null], default: null },
  previewUrl: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue', 'update:previewUrl', 'uploaded']);

const inputRef = ref(null);
const uploading = ref(false);
const errorMessage = ref('');
const localPreview = ref(props.previewUrl || '');

watch(() => props.previewUrl, (next) => {
  if (next) localPreview.value = next;
});

watch(() => props.modelValue, (next) => {
  if (!props.multiple && !next) {
    localPreview.value = '';
  }
});

const acceptAttr = computed(() => (
  props.kind === 'pdf' ? 'application/pdf,.pdf' : 'image/jpeg,image/png,image/webp'
));

const maxBytes = computed(() => (props.kind === 'pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024));
const maxLabel = computed(() => (props.kind === 'pdf' ? 'PDF up to 10 MB' : 'JPG, PNG, or WEBP up to 5 MB'));

const galleryItems = computed(() => (
  props.multiple && Array.isArray(props.modelValue) ? props.modelValue : []
));

function validateClientFile(file) {
  const allowed = props.kind === 'pdf'
    ? ['application/pdf']
    : ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return props.kind === 'pdf'
      ? 'Only PDF files are accepted.'
      : 'Only JPG, PNG, and WEBP image files are accepted.';
  }
  if (file.size > maxBytes.value) {
    return `File exceeds the ${props.kind === 'pdf' ? '10 MB' : '5 MB'} size limit.`;
  }
  return '';
}

async function uploadSingleFile(file) {
  const validationError = validateClientFile(file);
  if (validationError) throw new Error(validationError);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', props.folder);
  formData.append('slug', props.slug || 'item');
  formData.append('prefix', props.prefix);
  formData.append('kind', props.kind);
  formData.append('isPublished', props.isPublished ? 'true' : 'false');

  return await $fetch('/api/admin/storage/upload', {
    method: 'POST',
    body: formData,
  });
}

async function onFileChange(event) {
  const files = Array.from(event.target?.files || []);
  if (!files.length) return;

  errorMessage.value = '';
  uploading.value = true;

  try {
    if (props.multiple) {
      const next = [...galleryItems.value];
      for (const file of files) {
        const res = await uploadSingleFile(file);
        next.push({
          storage_path: res.ref,
          alt_text: '',
          previewUrl: res.previewUrl,
          sort_order: next.length + 1,
        });
      }
      emit('update:modelValue', next);
      emit('uploaded', next);
    } else {
      const res = await uploadSingleFile(files[0]);
      localPreview.value = res.previewUrl || '';
      emit('update:modelValue', res.ref);
      emit('update:previewUrl', res.previewUrl || '');
      emit('uploaded', res);
    }
  } catch (err) {
    errorMessage.value = extractApiError(err, err?.message || 'Upload failed. Please try again.');
  } finally {
    uploading.value = false;
    if (inputRef.value) inputRef.value.value = '';
  }
}

function triggerPicker() {
  inputRef.value?.click();
}

function removeSingle() {
  localPreview.value = '';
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
            {{ uploading ? 'Uploading...' : 'Replace' }}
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
          {{ uploading ? 'Uploading...' : `Upload ${kind === 'pdf' ? 'PDF' : 'image'}` }}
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
          {{ uploading ? 'Uploading gallery image...' : 'Add gallery images' }}
        </button>
        <p class="admin-field-hint">{{ maxLabel }}. Upload one or more screenshots.</p>
      </div>
    </template>

    <p v-if="errorMessage" class="admin-field-error" role="alert">{{ errorMessage }}</p>
  </div>
</template>
