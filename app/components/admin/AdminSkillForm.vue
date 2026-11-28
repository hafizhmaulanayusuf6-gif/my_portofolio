<script setup>
import { TECH_ICON_OPTIONS } from '~/utils/techIcons.js';

const props = defineProps({
  initial: { type: Object, default: null },
  submitting: { type: Boolean, default: false },
  submitLabel: { type: String, default: 'Save skill' },
});

const emit = defineEmits(['submit']);

const categorySuggestions = [
  'Frontend Development',
  'Backend Development',
  'Mobile Development',
  'UI/UX',
  'Development Workflow',
];

const form = reactive({
  name: props.initial?.name || '',
  category: props.initial?.category || 'Frontend Development',
  description: props.initial?.description || '',
  icon_name: props.initial?.icon_name || props.initial?.icon || '',
  is_published: props.initial ? Boolean(props.initial.is_published ?? props.initial.is_visible) : true,
  sort_order: props.initial?.sort_order ?? 0,
});

const formError = ref('');
const fieldErrors = reactive({});
const savedSnapshot = ref(JSON.stringify(form));
const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);
useUnsavedGuard(isDirty);

function validate() {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  formError.value = '';
  if (!form.name.trim()) fieldErrors.name = 'Skill name is required.';
  if (!form.category.trim()) fieldErrors.category = 'Category is required.';
  if (Object.keys(fieldErrors).length) {
    formError.value = 'Fix the highlighted fields before saving.';
    return false;
  }
  return true;
}

function onSubmit() {
  if (!validate()) return;
  savedSnapshot.value = JSON.stringify(form);
  emit('submit', {
    name: form.name.trim(),
    category: form.category.trim(),
    description: form.description.trim() || null,
    icon_name: form.icon_name || null,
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
      <h2>Skill details</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="skill-name">Skill name *</label>
          <input id="skill-name" v-model="form.name" class="admin-input" type="text" placeholder="e.g. Responsive Front-End Interfaces" required>
          <p v-if="fieldErrors.name" class="admin-field-error">{{ fieldErrors.name }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="skill-category">Category *</label>
          <input id="skill-category" v-model="form.category" class="admin-input" list="skill-category-list" type="text" required>
          <datalist id="skill-category-list">
            <option v-for="cat in categorySuggestions" :key="cat" :value="cat" />
          </datalist>
          <p v-if="fieldErrors.category" class="admin-field-error">{{ fieldErrors.category }}</p>
        </div>
      </div>

      <div class="admin-field">
        <label class="admin-label" for="skill-desc">Description (optional)</label>
        <textarea id="skill-desc" v-model="form.description" class="admin-textarea" rows="3" placeholder="Short practical description without proficiency percentages" />
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="skill-icon">Optional icon</label>
          <select id="skill-icon" v-model="form.icon_name" class="admin-select">
            <option value="">No icon</option>
            <option v-for="opt in TECH_ICON_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="skill-order">Sort order</label>
          <input id="skill-order" v-model.number="form.sort_order" class="admin-input" type="number" min="0" step="1">
        </div>
      </div>

      <div class="admin-checkbox-row">
        <label class="admin-checkbox">
          <input v-model="form.is_published" type="checkbox">
          <span>Published (visible in public Skills section)</span>
        </label>
      </div>
    </section>

    <div class="admin-form-footer">
      <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/skills">Cancel</NuxtLink>
      <button class="admin-btn" type="submit" :disabled="submitting">
        {{ submitting ? 'Saving...' : submitLabel }}
      </button>
    </div>
  </form>
</template>
