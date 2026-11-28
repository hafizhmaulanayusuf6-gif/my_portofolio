<script setup>
const props = defineProps({
  initial: { type: Object, default: null },
  submitting: { type: Boolean, default: false },
  submitLabel: { type: String, default: 'Save experience' },
});

const emit = defineEmits(['submit']);

const form = reactive({
  title: props.initial?.title || '',
  organization: props.initial?.organization || '',
  description: props.initial?.description || '',
  start_date: props.initial?.start_date || '',
  end_date: props.initial?.is_current ? '' : (props.initial?.end_date || ''),
  is_current: Boolean(props.initial?.is_current),
  location: props.initial?.location || '',
  is_published: props.initial ? Boolean(props.initial.is_published) : true,
  sort_order: props.initial?.sort_order ?? 0,
});

const formError = ref('');
const fieldErrors = reactive({});
const savedSnapshot = ref(JSON.stringify(form));
const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);
useUnsavedGuard(isDirty);

watch(() => form.is_current, (current) => {
  if (current) {
    form.end_date = '';
    delete fieldErrors.end_date;
  }
});

function validate() {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  formError.value = '';

  if (!form.title.trim()) fieldErrors.title = 'Role or experience title is required.';
  if (!form.description.trim()) fieldErrors.description = 'Description is required.';
  if (!form.is_current && form.start_date && form.end_date && form.end_date < form.start_date) {
    fieldErrors.end_date = 'End date cannot be earlier than start date.';
  }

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
    title: form.title.trim(),
    organization: form.organization.trim() || null,
    description: form.description.trim(),
    start_date: form.start_date || null,
    end_date: form.is_current ? null : (form.end_date || null),
    is_current: form.is_current,
    location: form.location.trim() || null,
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
      <h2>Experience details</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="exp-title">Role or title *</label>
          <input id="exp-title" v-model="form.title" class="admin-input" type="text" placeholder="e.g. Software development student" required>
          <p v-if="fieldErrors.title" class="admin-field-error">{{ fieldErrors.title }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="exp-org">Organization (optional)</label>
          <input id="exp-org" v-model="form.organization" class="admin-input" type="text" placeholder="School, program, or organization">
        </div>
      </div>

      <div class="admin-field">
        <label class="admin-label" for="exp-desc">Description *</label>
        <textarea id="exp-desc" v-model="form.description" class="admin-textarea" rows="3" placeholder="What you learned, practiced, or built" required />
        <p v-if="fieldErrors.description" class="admin-field-error">{{ fieldErrors.description }}</p>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="exp-start">Start date (optional)</label>
          <input id="exp-start" v-model="form.start_date" class="admin-input" type="date">
        </div>

        <div class="admin-field">
          <label class="admin-label" for="exp-end">End date (optional)</label>
          <input id="exp-end" v-model="form.end_date" class="admin-input" type="date" :disabled="form.is_current">
          <p v-if="form.is_current" class="admin-field-hint">End date is cleared while "Current experience" is enabled.</p>
          <p v-if="fieldErrors.end_date" class="admin-field-error">{{ fieldErrors.end_date }}</p>
        </div>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="exp-location">Location (optional)</label>
          <input id="exp-location" v-model="form.location" class="admin-input" type="text" placeholder="Cianjur, Indonesia">
        </div>

        <div class="admin-field">
          <label class="admin-label" for="exp-order">Sort order</label>
          <input id="exp-order" v-model.number="form.sort_order" class="admin-input" type="number" min="0" step="1">
        </div>
      </div>

      <div class="admin-checkbox-row">
        <label class="admin-checkbox">
          <input v-model="form.is_current" type="checkbox">
          <span>Current experience (ongoing)</span>
        </label>
        <label class="admin-checkbox">
          <input v-model="form.is_published" type="checkbox">
          <span>Published (visible on Homepage Experience section)</span>
        </label>
      </div>
    </section>

    <div class="admin-form-footer">
      <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/experiences">Cancel</NuxtLink>
      <button class="admin-btn" type="submit" :disabled="submitting">
        {{ submitting ? 'Saving...' : submitLabel }}
      </button>
    </div>
  </form>
</template>
