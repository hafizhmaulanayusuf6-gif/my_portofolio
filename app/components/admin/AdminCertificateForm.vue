<script setup>
const props = defineProps({
  initial: { type: Object, default: null },
  submitting: { type: Boolean, default: false },
  submitLabel: { type: String, default: 'Save certificate' },
});

const emit = defineEmits(['submit']);

const form = reactive({
  title: props.initial?.title || '',
  slug: props.initial?.slug || '',
  issuer: props.initial?.issuer || '',
  issue_date: props.initial?.issue_date || '',
  expiry_date: props.initial?.expiry_date || '',
  credential_id: props.initial?.credential_id || '',
  credential_url: props.initial?.credential_url || '',
  description: props.initial?.description || '',
  image_path: props.initial?.image_path || null,
  document_path: props.initial?.document_path || null,
  topicsInput: Array.isArray(props.initial?.technologies) ? props.initial.technologies.join(', ') : '',
  is_featured: Boolean(props.initial?.is_featured),
  is_published: Boolean(props.initial?.is_published),
  sort_order: props.initial?.sort_order ?? 0,
});

const imagePreviewUrl = ref(props.initial?.imagePreviewUrl || '');
const docPreviewUrl = ref(props.initial?.documentPreviewUrl || '');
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
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  formError.value = '';

  if (!form.title.trim()) fieldErrors.title = 'Certificate title is required.';
  if (!form.issuer.trim()) fieldErrors.issuer = 'Issuing organization is required.';
  if (!slugifyClient(form.slug || form.title)) fieldErrors.slug = 'Enter a valid URL slug.';
  if (form.issue_date && form.expiry_date && form.expiry_date < form.issue_date) {
    fieldErrors.expiry_date = 'Expiry date cannot be earlier than issue date.';
  }
  if (!validateUrl(form.credential_url)) {
    fieldErrors.credential_url = 'Enter a valid http:// or https:// URL.';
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
  const technologies = form.topicsInput
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  emit('submit', {
    title: form.title.trim(),
    slug: slugifyClient(form.slug || form.title),
    issuer: form.issuer.trim(),
    issue_date: form.issue_date || null,
    expiry_date: form.expiry_date || null,
    credential_id: form.credential_id.trim() || null,
    credential_url: form.credential_url.trim() || null,
    description: form.description.trim() || null,
    image_path: form.image_path,
    document_path: form.document_path,
    technologies,
    is_featured: form.is_featured,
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
      <h2>Certificate metadata</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="cert-title">Certificate title *</label>
          <input id="cert-title" v-model="form.title" class="admin-input" type="text" placeholder="Course or certification name" required>
          <p v-if="fieldErrors.title" class="admin-field-error">{{ fieldErrors.title }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="cert-slug">Slug *</label>
          <input id="cert-slug" v-model="form.slug" class="admin-input" type="text" placeholder="certificate-slug" required @input="slugManuallyEdited = true">
          <p v-if="fieldErrors.slug" class="admin-field-error">{{ fieldErrors.slug }}</p>
        </div>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="cert-issuer">Issuing organization *</label>
          <input id="cert-issuer" v-model="form.issuer" class="admin-input" type="text" placeholder="Organization name" required>
          <p v-if="fieldErrors.issuer" class="admin-field-error">{{ fieldErrors.issuer }}</p>
        </div>

        <div class="admin-field">
          <label class="admin-label" for="cert-topics">Technologies or topics</label>
          <input id="cert-topics" v-model="form.topicsInput" class="admin-input" type="text" placeholder="JavaScript, Vue, SQL (comma separated)">
        </div>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="cert-issue">Issue date</label>
          <input id="cert-issue" v-model="form.issue_date" class="admin-input" type="date">
        </div>

        <div class="admin-field">
          <label class="admin-label" for="cert-expiry">Expiry date (optional)</label>
          <input id="cert-expiry" v-model="form.expiry_date" class="admin-input" type="date">
          <p v-if="fieldErrors.expiry_date" class="admin-field-error">{{ fieldErrors.expiry_date }}</p>
        </div>
      </div>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="cert-cred-id">Credential ID (optional)</label>
          <input id="cert-cred-id" v-model="form.credential_id" class="admin-input" type="text" placeholder="Certificate verification ID">
        </div>

        <div class="admin-field">
          <label class="admin-label" for="cert-cred-url">Verification URL (optional)</label>
          <input id="cert-cred-url" v-model="form.credential_url" class="admin-input" type="url" placeholder="https://issuer.example/verify/...">
          <p v-if="fieldErrors.credential_url" class="admin-field-error">{{ fieldErrors.credential_url }}</p>
        </div>
      </div>

      <div class="admin-field">
        <label class="admin-label" for="cert-desc">Description (optional)</label>
        <textarea id="cert-desc" v-model="form.description" class="admin-textarea" rows="3" placeholder="Brief note about what this certification covered" />
      </div>
    </section>

    <section class="admin-form-section">
      <h2>Certificate files</h2>

      <AdminFileUpload
        v-model="form.image_path"
        v-model:preview-url="imagePreviewUrl"
        label="Certificate preview image"
        hint="JPG, PNG, or WEBP normalized to high-detail WebP (max 2400px, 5 MB) to preserve certificate text readability."
        folder="certificates"
        :slug="form.slug || form.title || 'certificate'"
        prefix="image"
        kind="image"
        preset="certificate"
        :is-published="form.is_published"
      />

      <AdminFileUpload
        v-model="form.document_path"
        v-model:preview-url="docPreviewUrl"
        label="Certificate PDF document (optional)"
        hint="PDF up to 10 MB. Stored privately while Draft, promoted to public storage when Published."
        folder="certificates"
        :slug="form.slug || form.title || 'certificate'"
        prefix="document"
        kind="pdf"
        :is-published="form.is_published"
      />
    </section>

    <section class="admin-form-section">
      <h2>Visibility and ordering</h2>

      <div class="admin-field-grid">
        <div class="admin-field">
          <label class="admin-label" for="cert-order">Sort order</label>
          <input id="cert-order" v-model.number="form.sort_order" class="admin-input" type="number" min="0" step="1">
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
      <NuxtLink class="admin-btn admin-btn-secondary" to="/admin/certificates">Cancel</NuxtLink>
      <div class="admin-form-actions">
        <button class="admin-btn" type="submit" :disabled="submitting">
          {{ submitting ? 'Saving...' : submitLabel }}
        </button>
      </div>
    </div>
  </form>
</template>
