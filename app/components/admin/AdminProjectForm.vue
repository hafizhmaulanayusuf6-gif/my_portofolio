<script setup>
const props = defineProps({
  initial: { type: Object, default: null },
  technologies: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
  submitLabel: { type: String, default: 'Save project' },
});

const emit = defineEmits(['submit']);

const categorySuggestions = [
  'Web App',
  'Landing Page',
  'Portfolio',
  'Mobile Application',
  'Management & POS',
];

const statusOptions = ['', 'Prototype', 'In Progress', 'Completed'];

const form = reactive({
  title: props.initial?.title || '',
  slug: props.initial?.slug || '',
  category: props.initial?.category || 'Web App',
  category_label: props.initial?.category_label || '',
  short_description: props.initial?.short_description || props.initial?.description || '',
  description: props.initial?.description || '',
  project_status: props.initial?.project_status || '',
  github_url: props.initial?.github_url || '',
  live_url: props.initial?.live_url || '',
  cover_path: props.initial?.cover_path || null,
  image_alt: props.initial?.image_alt || '',
  gallery: Array.isArray(props.initial?.gallery) ? props.initial.gallery.map((g) => ({ ...g })) : [],
  technology_ids: Array.isArray(props.initial?.technology_ids) ? [...props.initial.technology_ids] : [],
  is_featured: Boolean(props.initial?.is_featured),
  is_published: Boolean(props.initial?.is_published),
  sort_order: props.initial?.sort_order ?? 0,
});

const coverPreviewUrl = ref(props.initial?.coverPreviewUrl || '');
const slugManuallyEdited = ref(Boolean(props.initial?.slug));
const formError = ref('');
const fieldErrors = reactive({});
const savedSnapshot = ref(JSON.stringify(form));

const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);
useUnsavedGuard(isDirty);

watch(() => form.title, (nextTitle) => {
  if (!slugManuallyEdited.value) {
    form.slug = slugifyClient(nextTitle);
  }
});

function onSlugInput() {
  slugManuallyEdited.value = true;
}

function toggleTechnology(id) {
  if (form.technology_ids.includes(id)) {
    form.technology_ids = form.technology_ids.filter((item) => item !== id);
  } else {
    form.technology_ids = [...form.technology_ids, id];
  }
}

function validateUrl(value) {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function validate() {
  Object.keys(fieldErrors).forEach((key) => delete fieldErrors[key]);
  formError.value = '';

  if (!form.title.trim()) fieldErrors.title = 'Project title is required.';
  if (!slugifyClient(form.slug || form.title)) fieldErrors.slug = 'Enter a valid URL slug.';
  if (!form.category.trim()) fieldErrors.category = 'Category is required.';
  if (!form.short_description.trim() && !form.description.trim()) {
    fieldErrors.description = 'Enter a short or full project description.';
  }
  if (!validateUrl(form.github_url)) fieldErrors.github_url = 'Enter a valid http:// or https:// URL.';
  if (!validateUrl(form.live_url)) fieldErrors.live_url = 'Enter a valid http:// or https:// URL.';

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
    ...form,
    slug: slugifyClient(form.slug || form.title),
    description: form.description.trim() || form.short_description.trim(),
    short_description: form.short_description.trim() || form.description.trim(),
  });
}
</script>

<template>
  <form class="admin-form" novalidate @submit.prevent="onSubmit">
    <div v-if="formError" class="admin-alert admin-alert-error" role="alert">
      <p>{{ formError }}</p>
    </div>

    <section class="admin-form-section">
      <h2>Project details</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="proj-title">Project title *</label>
          <input
            id="proj-title"
            v-model="form.title"
            class="admin-input"
            type="text"
            placeholder="Project name"
            required
          >
          <p v-if="fieldErrors.title" class="admin-field-error">{{ fieldErrors.title }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="proj-slug">Slug *</label>
          <input
            id="proj-slug"
            v-model="form.slug"
            class="admin-input"
            type="text"
            placeholder="project-slug"
            required
            @input="onSlugInput"
          >
          <p class="admin-field-hint">Auto-suggested from title; must be unique.</p>
          <p v-if="fieldErrors.slug" class="admin-field-error">{{ fieldErrors.slug }}</p>
        </div>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="proj-category">Category *</label>
          <input
            id="proj-category"
            v-model="form.category"
            class="admin-input"
            list="project-category-list"
            type="text"
            placeholder="Web App"
            required
          >
          <datalist id="project-category-list">
            <option v-for="item in categorySuggestions" :key="item" :value="item" />
          </datalist>
          <p v-if="fieldErrors.category" class="admin-field-error">{{ fieldErrors.category }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="proj-status">Project status</label>
          <select id="proj-status" v-model="form.project_status" class="admin-select">
            <option value="">None</option>
            <option v-for="status in statusOptions.filter(Boolean)" :key="status" :value="status">
              {{ status }}
            </option>
          </select>
          <p class="admin-field-hint">Development stage (separate from Draft/Published visibility).</p>
        </div>
      </div>

      <div class="admin-field">
        <label class="admin-label" for="proj-short-desc">Short description *</label>
        <textarea
          id="proj-short-desc"
          v-model="form.short_description"
          class="admin-textarea"
          rows="2"
          placeholder="Concise summary shown on project cards"
        />
      </div>

      <div class="admin-field">
        <label class="admin-label" for="proj-desc">Full description</label>
        <textarea
          id="proj-desc"
          v-model="form.description"
          class="admin-textarea"
          rows="4"
          placeholder="Detailed project scope, goals, and key features"
        />
        <p v-if="fieldErrors.description" class="admin-field-error">{{ fieldErrors.description }}</p>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="proj-github">GitHub URL</label>
          <input
            id="proj-github"
            v-model="form.github_url"
            class="admin-input"
            type="url"
            placeholder="https://github.com/username/repository"
          >
          <p v-if="fieldErrors.github_url" class="admin-field-error">{{ fieldErrors.github_url }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="proj-live">Live Demo URL</label>
          <input
            id="proj-live"
            v-model="form.live_url"
            class="admin-input"
            type="url"
            placeholder="https://example.vercel.app"
          >
          <p v-if="fieldErrors.live_url" class="admin-field-error">{{ fieldErrors.live_url }}</p>
        </div>
      </div>
    </section>

    <section class="admin-form-section">
      <h2>Technologies</h2>
      <p class="admin-field-hint">
        Select technologies from the centralized catalog. Need another one? Add it in
        <NuxtLink class="admin-inline-link" to="/admin/technologies/new">Technologies</NuxtLink>.
      </p>

      <div v-if="!technologies.length" class="admin-empty">
        <p>No technologies found yet. Create entries in Technologies to link them here.</p>
      </div>

      <div v-else class="admin-tech-picker" role="group" aria-label="Select project technologies">
        <label
          v-for="tech in technologies"
          :key="tech.id"
          class="admin-tech-option"
          :class="{ 'is-selected': form.technology_ids.includes(tech.id) }"
        >
          <input
            type="checkbox"
            :checked="form.technology_ids.includes(tech.id)"
            @change="toggleTechnology(tech.id)"
          >
          <span>{{ tech.name }}</span>
        </label>
      </div>
    </section>

    <section class="admin-form-section">
      <h2>Media uploads</h2>

      <AdminFileUpload
        v-model="form.cover_path"
        v-model:preview-url="coverPreviewUrl"
        label="Cover image"
        hint="JPG, PNG, or WEBP automatically normalized to WebP (max 1920px, 5 MB). Draft covers stay in private storage until published."
        folder="projects"
        :slug="form.slug || form.title || 'project'"
        prefix="cover"
        kind="image"
        preset="project"
        :is-published="form.is_published"
      />

      <div class="admin-field">
        <label class="admin-label" for="proj-alt">Cover image alt text</label>
        <input
          id="proj-alt"
          v-model="form.image_alt"
          class="admin-input"
          type="text"
          placeholder="Accessible description of the cover screenshot"
        >
      </div>

      <AdminFileUpload
        v-model="form.gallery"
        label="Gallery images"
        hint="Optional additional screenshots (auto-converted to WebP, max 1920px). Reorder or remove any time."
        folder="projects"
        :slug="form.slug || form.title || 'project'"
        prefix="gallery"
        kind="image"
        preset="project"
        multiple
        :is-published="form.is_published"
      />
    </section>

    <section class="admin-form-section">
      <h2>Visibility and ordering</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="proj-order">Sort order</label>
          <input
            id="proj-order"
            v-model.number="form.sort_order"
            class="admin-input"
            type="number"
            min="0"
            step="1"
          >
          <p class="admin-field-hint">Lower numbers appear first on the Homepage and /projects.</p>
        </div>

        <div class="admin-field">
          <span class="admin-label">Display flags</span>
          <div class="admin-checkbox-row">
            <label class="admin-checkbox">
              <input v-model="form.is_published" type="checkbox">
              <span>Published (visible on public site)</span>
            </label>
            <label class="admin-checkbox">
              <input v-model="form.is_featured" type="checkbox">
              <span>Featured on Homepage</span>
            </label>
          </div>
        </div>
      </div>
    </section>

    <div class="admin-form-footer">
      <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/projects">Cancel</NuxtLink>
      <div class="admin-form-actions">
        <button class="admin-btn" type="submit" :disabled="submitting">
          {{ submitting ? 'Saving...' : submitLabel }}
        </button>
      </div>
    </div>
  </form>
</template>
