<script setup>
const props = defineProps({
  initial: { type: Object, default: null },
  submitting: { type: Boolean, default: false },
  submitLabel: { type: String, default: 'Save technology' },
  serverFieldErrors: { type: Object, default: () => ({}) },
});

const emit = defineEmits(['submit']);

const categorySuggestions = ['Frontend & UI', 'Backend & Data', 'Mobile & Workflow', 'Other tools'];

const form = reactive({
  name: props.initial?.name || '',
  slug: props.initial?.slug || '',
  category: props.initial?.category || 'Frontend & UI',
  icon_name: props.initial?.icon_name || '',
  icon_url: props.initial?.icon_url || null,
  color: props.initial?.color || '',
  is_published: props.initial ? Boolean(props.initial.is_published) : true,
  sort_order: props.initial?.sort_order ?? 0,
});

const iconPreviewUrl = ref(props.initial?.iconPreviewUrl || '');
const slugManuallyEdited = ref(Boolean(props.initial?.slug));
const formError = ref('');
const fieldErrors = reactive({});
const savedSnapshot = ref(JSON.stringify(form));
const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);
useUnsavedGuard(isDirty);

function markSaved() {
  savedSnapshot.value = JSON.stringify(form);
}

defineExpose({ markSaved });

watch(() => props.serverFieldErrors, (next) => {
  if (!next || typeof next !== 'object') return;
  if (next.name) fieldErrors.name = next.name;
  if (next.slug) fieldErrors.slug = next.slug;
}, { deep: true });

watch(() => form.name, (next) => {
  delete fieldErrors.name;
  if (!slugManuallyEdited.value) {
    delete fieldErrors.slug;
    form.slug = slugifyClient(next);
  }
});

watch(() => form.slug, () => {
  delete fieldErrors.slug;
});

watch(() => form.color, () => {
  delete fieldErrors.color;
});

function onIconImported(result) {
  // When editing an existing record, /api/admin/icons/import already persisted icon fields to DB
  if (result?.updatedRecord) {
    const snap = JSON.parse(savedSnapshot.value);
    snap.icon_name = form.icon_name;
    snap.icon_url = form.icon_url;
    snap.color = form.color;
    savedSnapshot.value = JSON.stringify(snap);
  }
}

function validate() {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  formError.value = '';
  if (!form.name.trim()) fieldErrors.name = 'Technology name is required.';
  if (!slugifyClient(form.slug || form.name)) fieldErrors.slug = 'Enter a valid slug.';
  if (form.color.trim() && !/^#[0-9a-fA-F]{6}$/.test(form.color.trim())) {
    fieldErrors.color = 'Use a 6-digit hex color such as #F36B21.';
  }
  if (Object.keys(fieldErrors).length) {
    formError.value = 'Fix the highlighted fields before saving.';
    return false;
  }
  return true;
}

function onSubmit() {
  if (!validate()) return;
  emit('submit', {
    name: form.name.trim(),
    slug: slugifyClient(form.slug || form.name),
    category: form.category.trim() || 'Other tools',
    icon_name: form.icon_name.trim() || null,
    icon_url: form.icon_url,
    color: form.color.trim() || null,
    is_published: form.is_published,
    sort_order: form.sort_order,
  });
}
</script>

<template>
  <form class="admin-form" novalidate @submit.prevent="onSubmit">
    <div v-if="formError" class="admin-alert admin-alert-error" role="alert">
      <p>{{ formError }}</p>
    </div>

    <section class="admin-form-section">
      <h2>Technology details</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="tech-name">Technology name *</label>
          <input id="tech-name" v-model="form.name" class="admin-input" type="text" placeholder="e.g. Supabase" required>
          <p v-if="fieldErrors.name" class="admin-field-error">{{ fieldErrors.name }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="tech-slug">Slug *</label>
          <input id="tech-slug" v-model="form.slug" class="admin-input" type="text" placeholder="supabase" required @input="slugManuallyEdited = true">
          <p v-if="fieldErrors.slug" class="admin-field-error">{{ fieldErrors.slug }}</p>
        </div>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="tech-category">Category</label>
          <input id="tech-category" v-model="form.category" class="admin-input" list="tech-category-list" type="text">
          <datalist id="tech-category-list">
            <option v-for="cat in categorySuggestions" :key="cat" :value="cat" />
          </datalist>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="tech-order">Sort order</label>
          <input id="tech-order" v-model.number="form.sort_order" class="admin-input" type="number" min="0" step="1">
        </div>
      </div>
    </section>

    <section class="admin-form-section">
      <h2>Brand icon and color</h2>

      <AdminTechnologyIconPicker
        v-model:icon-name="form.icon_name"
        v-model:icon-url="form.icon_url"
        v-model:preview-url="iconPreviewUrl"
        v-model:color="form.color"
        :tech-slug="form.slug"
        :tech-name="form.name"
        :is-published="form.is_published"
        :technology-id="props.initial?.id || ''"
        @imported="onIconImported"
      />

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="tech-icon-slug">Icon slug (Simple Icons)</label>
          <input
            id="tech-icon-slug"
            v-model="form.icon_name"
            class="admin-input"
            type="text"
            placeholder="Auto-filled when you pick an icon"
          >
          <p class="admin-field-hint">Populated automatically from the Simple Icons picker above.</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="tech-color">Brand color (optional hex override)</label>
          <div class="icon-color-input-wrap">
            <span
              class="admin-color-swatch icon-color-swatch-box"
              :style="{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(form.color.trim()) ? form.color.trim() : 'transparent' }"
              aria-hidden="true"
            />
            <input id="tech-color" v-model="form.color" class="admin-input" type="text" placeholder="#3FCF8E">
          </div>
          <p v-if="fieldErrors.color" class="admin-field-error">{{ fieldErrors.color }}</p>
        </div>
      </div>

      <div class="admin-checkbox-row">
        <label class="admin-checkbox">
          <input v-model="form.is_published" type="checkbox">
          <span>Published (shown in Homepage Technologies grid; unpublished technologies can still be linked to projects)</span>
        </label>
      </div>
    </section>

    <div class="admin-form-footer">
      <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/technologies">Cancel</NuxtLink>
      <button class="admin-btn" type="submit" :disabled="submitting">
        {{ submitting ? 'Saving...' : submitLabel }}
      </button>
    </div>
  </form>
</template>
