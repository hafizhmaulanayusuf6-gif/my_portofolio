<script setup>
import { TECH_ICONS } from '~/utils/techIcons.js';
import { formatByteSize } from '~/utils/imageToWebp.js';

const props = defineProps({
  iconName: { type: String, default: '' },
  iconUrl: { type: String, default: null },
  previewUrl: { type: String, default: '' },
  color: { type: String, default: '' },
  techSlug: { type: String, default: '' },
  techName: { type: String, default: '' },
  isPublished: { type: Boolean, default: true },
  technologyId: { type: String, default: '' },
});

const emit = defineEmits([
  'update:iconName',
  'update:iconUrl',
  'update:previewUrl',
  'update:color',
  'imported',
]);

const MAX_SVG_UPLOAD_BYTES = 250 * 1024;

const searchQuery = ref('');
const searching = ref(false);
const searchError = ref('');
const results = ref([]);
const hasSearched = ref(false);

const selectedCandidate = ref(null);
const previewLoading = ref(false);
const previewError = ref('');
const candidatePreview = ref(null);

const importing = ref(false);
const importError = ref('');
const importStatus = ref('');

const customInputRef = ref(null);
const customUploading = ref(false);
const customError = ref('');
const customStatus = ref('');

let debounceTimer = null;
let searchSeq = 0;
let previewSeq = 0;

const activeSourceLabel = computed(() => {
  if (props.iconUrl) return 'Stored SVG in Supabase Storage';
  if (props.iconName && TECH_ICONS[props.iconName.toLowerCase()]) return 'Local Simple Icons fallback';
  return 'Generic fallback icon';
});

const hasLocalFallback = computed(() => Boolean(props.iconName && TECH_ICONS[props.iconName.toLowerCase()]));

async function runSearch(raw) {
  const q = raw.trim();
  searchError.value = '';

  if (q.length < 2) {
    results.value = [];
    hasSearched.value = false;
    searching.value = false;
    return;
  }

  const seq = ++searchSeq;
  searching.value = true;

  try {
    const res = await $fetch('/api/admin/icons/search', {
      query: { q, limit: 20 },
    });
    if (seq !== searchSeq) return;
    results.value = Array.isArray(res?.items) ? res.items : [];
    hasSearched.value = true;
  } catch (err) {
    if (seq !== searchSeq) return;
    results.value = [];
    hasSearched.value = true;
    searchError.value = extractApiError(err, 'Could not search the Simple Icons catalog.');
  } finally {
    if (seq === searchSeq) searching.value = false;
  }
}

watch(searchQuery, (next) => {
  if (debounceTimer) clearTimeout(debounceTimer);
  const trimmed = next.trim();
  if (trimmed.length < 2) {
    results.value = [];
    hasSearched.value = false;
    searchError.value = '';
    searching.value = false;
    return;
  }
  debounceTimer = setTimeout(() => {
    runSearch(trimmed);
  }, 250);
});

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});

async function loadCandidatePreview(slug, hexColor) {
  const seq = ++previewSeq;
  previewLoading.value = true;
  previewError.value = '';
  candidatePreview.value = null;

  try {
    const query = { slug };
    if (hexColor && /^#[0-9a-fA-F]{6}$/.test(hexColor)) {
      query.color = hexColor;
    }
    const res = await $fetch('/api/admin/icons/preview', { query });
    if (seq !== previewSeq) return;
    candidatePreview.value = res;
  } catch (err) {
    if (seq !== previewSeq) return;
    previewError.value = extractApiError(err, 'Could not load icon preview from Simple Icons.');
  } finally {
    if (seq === previewSeq) previewLoading.value = false;
  }
}

function selectResult(item) {
  importError.value = '';
  importStatus.value = '';
  selectedCandidate.value = item;
  const officialColor = `#${item.hex}`;
  emit('update:iconName', item.slug);
  emit('update:color', officialColor);
  loadCandidatePreview(item.slug, officialColor);
}

// Re-render candidate preview if administrator manually overrides the brand hex color
watch(() => props.color, (nextColor) => {
  if (selectedCandidate.value && /^#[0-9a-fA-F]{6}$/.test((nextColor || '').trim())) {
    loadCandidatePreview(selectedCandidate.value.slug, nextColor.trim());
  }
});

async function importSelectedIcon() {
  if (!selectedCandidate.value) return;

  importing.value = true;
  importError.value = '';
  importStatus.value = '';

  const colorToUse = /^#[0-9a-fA-F]{6}$/.test((props.color || '').trim())
    ? props.color.trim().toUpperCase()
    : `#${selectedCandidate.value.hex}`;

  try {
    const res = await $fetch('/api/admin/icons/import', {
      method: 'POST',
      body: {
        slug: selectedCandidate.value.slug,
        techSlug: props.techSlug || props.techName || selectedCandidate.value.slug,
        color: colorToUse,
        isPublished: props.isPublished,
        technologyId: props.technologyId || null,
      },
    });

    emit('update:iconName', res.icon_name);
    emit('update:iconUrl', res.ref);
    emit('update:previewUrl', res.previewUrl || '');
    emit('update:color', res.color);
    emit('imported', res);

    importStatus.value = res.updatedRecord
      ? `Imported ${res.title} SVG (${formatByteSize(res.bytes)}) to Supabase Storage and updated this technology.`
      : `Imported ${res.title} SVG (${formatByteSize(res.bytes)}) to Supabase Storage. Save the form to persist this technology.`;
  } catch (err) {
    importError.value = extractApiError(err, 'Could not import the selected SVG icon.');
  } finally {
    importing.value = false;
  }
}

function clearSelection() {
  selectedCandidate.value = null;
  candidatePreview.value = null;
  previewError.value = '';
  importError.value = '';
  importStatus.value = '';
  customError.value = '';
  customStatus.value = '';
  emit('update:iconName', '');
  emit('update:iconUrl', null);
  emit('update:previewUrl', '');
}

function removeStoredIconOnly() {
  importStatus.value = '';
  customStatus.value = '';
  emit('update:iconUrl', null);
  emit('update:previewUrl', '');
}

function triggerCustomSvgPicker() {
  customInputRef.value?.click();
}

async function onCustomSvgChange(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  customError.value = '';
  customStatus.value = '';

  const isSvgName = file.name.toLowerCase().endsWith('.svg');
  const isSvgMime = !file.type || ['image/svg+xml', 'text/xml', 'application/xml'].includes(file.type.toLowerCase());
  if (!isSvgName && !isSvgMime) {
    customError.value = 'Only SVG (.svg) icon files are accepted for custom technology icons.';
    if (customInputRef.value) customInputRef.value.value = '';
    return;
  }

  if (file.size > MAX_SVG_UPLOAD_BYTES) {
    customError.value = 'Custom SVG icon exceeds the 250 KB size limit.';
    if (customInputRef.value) customInputRef.value.value = '';
    return;
  }

  customUploading.value = true;
  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'technologies');
    formData.append('slug', props.techSlug || props.techName || 'tech');
    formData.append('prefix', 'icon');
    formData.append('kind', 'svg');
    formData.append('isPublished', props.isPublished ? 'true' : 'false');
    if (/^#[0-9a-fA-F]{6}$/.test((props.color || '').trim())) {
      formData.append('color', props.color.trim().toUpperCase());
    }

    const res = await $fetch('/api/admin/storage/upload', {
      method: 'POST',
      body: formData,
    });

    selectedCandidate.value = null;
    candidatePreview.value = null;
    emit('update:iconUrl', res.ref);
    emit('update:previewUrl', res.previewUrl || '');
    customStatus.value = `Sanitized and stored custom SVG (${formatByteSize(res.bytes)}) from ${file.name}.`;
  } catch (err) {
    customError.value = extractApiError(err, 'Custom SVG failed validation or upload.');
  } finally {
    customUploading.value = false;
    if (customInputRef.value) customInputRef.value.value = '';
  }
}
</script>

<template>
  <div class="icon-picker">
    <div class="icon-picker-head">
      <div>
        <label class="admin-label" for="simple-icon-search">Search Simple Icons catalog</label>
        <p class="admin-field-hint">
          Search over 3,400 official brand icons by name or slug, then import the SVG directly into Supabase Storage.
        </p>
      </div>
    </div>

    <div class="icon-picker-search-row">
      <input
        id="simple-icon-search"
        v-model="searchQuery"
        class="admin-input"
        type="search"
        autocomplete="off"
        placeholder="Type at least 2 characters (e.g. Supabase, Insomnia, Pusher, Docker)..."
      >
      <button
        v-if="searchQuery"
        class="admin-btn admin-btn-secondary admin-btn-sm"
        type="button"
        @click="searchQuery = ''"
      >
        Clear search
      </button>
    </div>

    <p v-if="searching" class="icon-picker-status" role="status">Searching Simple Icons...</p>
    <p v-else-if="searchError" class="admin-field-error" role="alert">{{ searchError }}</p>

    <div v-else-if="results.length" class="icon-picker-results" role="listbox" aria-label="Matching Simple Icons">
      <button
        v-for="item in results"
        :key="item.slug"
        type="button"
        role="option"
        class="icon-picker-option"
        :class="{ 'is-selected': selectedCandidate?.slug === item.slug }"
        :aria-selected="selectedCandidate?.slug === item.slug"
        @click="selectResult(item)"
      >
        <span class="icon-picker-swatch" :style="{ backgroundColor: `#${item.hex}` }" aria-hidden="true" />
        <span class="icon-picker-option-meta">
          <span class="icon-picker-option-title">{{ item.title }}</span>
          <span class="icon-picker-option-slug">{{ item.slug }} · #{{ item.hex }}</span>
        </span>
      </button>
    </div>

    <div v-else-if="hasSearched && searchQuery.trim().length >= 2" class="icon-picker-empty" role="status">
      <p>No Simple Icons match "{{ searchQuery.trim() }}". Try another brand spelling or upload a custom SVG below.</p>
    </div>

    <!-- Selected catalog candidate preview & import action -->
    <div v-if="selectedCandidate" class="icon-picker-candidate">
      <div class="icon-picker-candidate-head">
        <div class="icon-picker-candidate-preview">
          <img
            v-if="candidatePreview?.svgDataUrl"
            class="icon-picker-svg-preview"
            :src="candidatePreview.svgDataUrl"
            :alt="`${selectedCandidate.title} icon preview`"
            width="28"
            height="28"
          >
          <span v-else class="icon-picker-swatch icon-picker-swatch-lg" :style="{ backgroundColor: `#${selectedCandidate.hex}` }" />

          <div>
            <p class="icon-picker-candidate-title">{{ selectedCandidate.title }}</p>
            <p class="icon-picker-candidate-meta">
              Slug: <code>{{ selectedCandidate.slug }}</code> · Brand hex: <code>#{{ selectedCandidate.hex }}</code>
              <span v-if="candidatePreview?.bytes"> · {{ formatByteSize(candidatePreview.bytes) }} SVG</span>
            </p>
          </div>
        </div>

        <div class="icon-picker-candidate-actions">
          <button
            class="admin-btn admin-btn-sm"
            type="button"
            :disabled="importing || previewLoading"
            @click="importSelectedIcon"
          >
            {{ importing ? 'Importing SVG...' : 'Use this icon' }}
          </button>
          <button
            class="admin-btn admin-btn-ghost admin-btn-sm"
            type="button"
            :disabled="importing"
            @click="clearSelection"
          >
            Clear selection
          </button>
        </div>
      </div>

      <p v-if="previewLoading" class="icon-picker-status" role="status">Loading sanitized SVG preview...</p>
      <p v-if="previewError" class="admin-field-error" role="alert">{{ previewError }}</p>
      <p v-if="importError" class="admin-field-error" role="alert">{{ importError }}</p>
      <p v-if="importStatus" class="icon-picker-success" role="status">{{ importStatus }}</p>
    </div>

    <!-- Current active technology icon state -->
    <div class="icon-picker-current">
      <div class="icon-picker-current-preview">
        <TechIcon
          :name="iconName"
          :label="techName || iconName || 'Technology'"
          :icon-url="previewUrl || ''"
          :color="color"
          eager
        />
        <div>
          <p class="icon-picker-current-title">
            Active icon: {{ iconName || (iconUrl ? 'Custom SVG' : 'Generic fallback') }}
          </p>
          <p class="icon-picker-current-meta">
            {{ activeSourceLabel }}
            <span v-if="!iconUrl && hasLocalFallback"> (still works for existing records)</span>
          </p>
        </div>
      </div>

      <div class="icon-picker-current-actions">
        <button
          v-if="iconUrl"
          class="admin-btn admin-btn-ghost admin-btn-sm"
          type="button"
          :disabled="importing || customUploading"
          @click="removeStoredIconOnly"
        >
          Remove stored SVG
        </button>
        <button
          v-if="iconName || iconUrl"
          class="admin-btn admin-btn-ghost admin-btn-sm"
          type="button"
          :disabled="importing || customUploading"
          @click="clearSelection"
        >
          Reset icon
        </button>
      </div>
    </div>

    <!-- Optional custom SVG upload for brands not listed in Simple Icons -->
    <details class="icon-picker-custom">
      <summary class="icon-picker-custom-summary">
        Brand missing from Simple Icons? Upload a custom SVG icon
      </summary>
      <div class="icon-picker-custom-body">
        <input
          ref="customInputRef"
          class="visually-hidden"
          type="file"
          accept=".svg,image/svg+xml"
          :disabled="customUploading"
          @change="onCustomSvgChange"
        >
        <p class="admin-field-hint">
          Accepts clean SVG files up to 250 KB. Scripts, foreignObject, event handlers, and external references are rejected server-side before optimization.
        </p>
        <div class="icon-picker-custom-actions">
          <button
            class="admin-btn admin-btn-secondary admin-btn-sm"
            type="button"
            :disabled="customUploading"
            @click="triggerCustomSvgPicker"
          >
            {{ customUploading ? 'Validating & uploading SVG...' : 'Upload custom SVG' }}
          </button>
        </div>
        <p v-if="customError" class="admin-field-error" role="alert">{{ customError }}</p>
        <p v-if="customStatus" class="icon-picker-success" role="status">{{ customStatus }}</p>
      </div>
    </details>
  </div>
</template>
