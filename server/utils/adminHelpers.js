import { randomBytes } from 'node:crypto';
import { createError } from 'h3';

export const PUBLIC_BUCKET = 'portfolio-public';
export const PRIVATE_BUCKET = 'portfolio-private';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function cleanString(value, maxLength = 2000) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLength);
}

export function cleanNullableString(value, maxLength = 2000) {
  const cleaned = cleanString(value, maxLength);
  return cleaned ? cleaned : null;
}

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

export function validateSlug(slug, label = 'Slug') {
  const normalized = slugify(slug);
  if (!normalized) {
    throw createError({ statusCode: 400, statusMessage: `${label} is required and must contain letters or numbers.` });
  }
  return normalized;
}

export function validateOptionalUrl(raw, label = 'URL') {
  const value = cleanString(raw, 1000);
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Invalid protocol');
    }
    return parsed.toString();
  } catch {
    throw createError({ statusCode: 400, statusMessage: `${label} must be a valid http or https URL.` });
  }
}

export function validateOptionalDate(raw, label = 'Date') {
  const value = cleanString(raw, 32);
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw createError({ statusCode: 400, statusMessage: `${label} must use YYYY-MM-DD format.` });
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    throw createError({ statusCode: 400, statusMessage: `${label} is not a valid calendar date.` });
  }
  return value;
}

export function validateHexColor(raw) {
  const value = cleanString(raw, 16);
  if (!value) return null;
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw createError({ statusCode: 400, statusMessage: 'Brand color must be a 6-digit hex code such as #F36B21.' });
  }
  return value.toUpperCase();
}

export function toInt(value, fallback = 0) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseAssetRef(ref) {
  const raw = cleanString(ref, 1024);
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/')) {
    return { type: 'external', bucket: null, key: raw, raw };
  }
  if (raw.startsWith('public:')) {
    return { type: 'storage', bucket: PUBLIC_BUCKET, key: raw.slice('public:'.length).replace(/^\/+/, ''), raw };
  }
  if (raw.startsWith('private:')) {
    return { type: 'storage', bucket: PRIVATE_BUCKET, key: raw.slice('private:'.length).replace(/^\/+/, ''), raw };
  }
  return { type: 'storage', bucket: PUBLIC_BUCKET, key: raw.replace(/^\/+/, ''), raw: `public:${raw.replace(/^\/+/, '')}` };
}

export function resolvePublicAssetUrl(ref, supabaseUrl) {
  const parsed = parseAssetRef(ref);
  if (!parsed) return null;
  if (parsed.type === 'external') return parsed.key;
  if (parsed.bucket !== PUBLIC_BUCKET || !supabaseUrl) return null;
  const encodedKey = parsed.key.split('/').map((part) => encodeURIComponent(part)).join('/');
  return `${supabaseUrl}/storage/v1/object/public/${PUBLIC_BUCKET}/${encodedKey}`;
}

export function validateUploadBuffer(buffer, declaredMime, kind) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'Uploaded file is empty.' });
  }

  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer.length >= 8
    && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
    && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a;
  const isWebp = buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  const isPdf = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';

  let detected = null;
  if (isJpeg) detected = { mime: 'image/jpeg', ext: 'jpg', isPdf: false };
  else if (isPng) detected = { mime: 'image/png', ext: 'png', isPdf: false };
  else if (isWebp) detected = { mime: 'image/webp', ext: 'webp', isPdf: false };
  else if (isPdf) detected = { mime: 'application/pdf', ext: 'pdf', isPdf: true };

  if (!detected) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Unsupported file content. Allowed formats are JPG, PNG, WEBP, and PDF.',
    });
  }

  if (kind === 'image' && detected.isPdf) {
    throw createError({ statusCode: 400, statusMessage: 'Only JPG, PNG, or WEBP images are allowed for this field.' });
  }
  if (kind === 'pdf' && !detected.isPdf) {
    throw createError({ statusCode: 400, statusMessage: 'Only PDF documents are allowed for this field.' });
  }

  const maxBytes = detected.isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (buffer.length > maxBytes) {
    const mb = detected.isPdf ? 10 : 5;
    throw createError({ statusCode: 400, statusMessage: `File exceeds the ${mb} MB size limit.` });
  }

  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
  if (declaredMime && !allowedMimes.includes(declaredMime.toLowerCase())) {
    throw createError({ statusCode: 400, statusMessage: 'Unsupported file MIME type.' });
  }

  return detected;
}

export function buildStorageObjectKey(folder, slug, prefix, ext) {
  const safeFolder = ['projects', 'certificates', 'technologies'].includes(folder) ? folder : 'projects';
  const safeSlug = slugify(slug) || 'item';
  const safePrefix = slugify(prefix) || 'file';
  const stamp = Date.now();
  const suffix = randomBytes(4).toString('hex');
  if (safeFolder === 'technologies') {
    return `technologies/${safeSlug}/${safePrefix}-${stamp}-${suffix}.${ext}`;
  }
  if (safePrefix === 'gallery') {
    return `${safeFolder}/${safeSlug}/gallery/${stamp}-${suffix}.${ext}`;
  }
  return `${safeFolder}/${safeSlug}/${safePrefix}-${stamp}-${suffix}.${ext}`;
}

export async function syncAssetVisibility(supabase, ref, isPublished) {
  const parsed = parseAssetRef(ref);
  if (!parsed || parsed.type !== 'storage') return ref || null;

  const targetBucket = isPublished ? PUBLIC_BUCKET : PRIVATE_BUCKET;
  const targetPrefix = isPublished ? 'public:' : 'private:';
  if (parsed.bucket === targetBucket) {
    return `${targetPrefix}${parsed.key}`;
  }

  const downloadRes = await supabase.storage.from(parsed.bucket).download(parsed.key);
  if (downloadRes.error || !downloadRes.data) {
    return ref;
  }

  const arrayBuffer = await downloadRes.data.arrayBuffer();
  const contentType = downloadRes.data.type || undefined;
  const uploadRes = await supabase.storage
    .from(targetBucket)
    .upload(parsed.key, Buffer.from(arrayBuffer), {
      contentType,
      upsert: true,
    });

  if (uploadRes.error) {
    throw createError({ statusCode: 500, statusMessage: 'Could not update asset visibility in Storage.' });
  }

  // Old object is removed only after copy to target bucket succeeded
  await supabase.storage.from(parsed.bucket).remove([parsed.key]);
  return `${targetPrefix}${parsed.key}`;
}

export async function deleteStorageRefs(supabase, refs) {
  const byBucket = new Map([
    [PUBLIC_BUCKET, []],
    [PRIVATE_BUCKET, []],
  ]);

  for (const ref of refs) {
    const parsed = parseAssetRef(ref);
    if (parsed && parsed.type === 'storage' && byBucket.has(parsed.bucket)) {
      byBucket.get(parsed.bucket).push(parsed.key);
    }
  }

  for (const [bucket, keys] of byBucket.entries()) {
    const uniqueKeys = [...new Set(keys)].filter(Boolean);
    if (uniqueKeys.length) {
      await supabase.storage.from(bucket).remove(uniqueKeys);
    }
  }
}

export function handleSupabaseError(error, fallbackMessage = 'The database request failed.', options = {}) {
  if (!error) return;
  if (import.meta.dev) {
    console.error('[admin-api]', error.code, error.message, error.details || '');
  }
  if (error.code === '23505') {
    const entity = options.entity || 'record';
    const raw = `${error.constraint || ''} ${error.message || ''} ${error.details || ''}`.toLowerCase();
    if (raw.includes('_name_key') || raw.includes('key (name)=')) {
      throw createError({
        statusCode: 409,
        statusMessage: `A ${entity} with this name already exists.`,
        data: { field: 'name', code: '23505' },
      });
    }
    if (raw.includes('_slug_key') || raw.includes('key (slug)=')) {
      throw createError({
        statusCode: 409,
        statusMessage: `This slug is already used by another ${entity}.`,
        data: { field: 'slug', code: '23505' },
      });
    }
    throw createError({
      statusCode: 409,
      statusMessage: `A ${entity} with this unique name or slug already exists.`,
      data: { code: '23505' },
    });
  }
  if (error.code === '23503') {
    throw createError({ statusCode: 409, statusMessage: 'This record is still referenced by another item.' });
  }
  if (error.code === '23514') {
    throw createError({ statusCode: 400, statusMessage: 'One or more values failed validation constraints.' });
  }
  if (error.code === '42501') {
    throw createError({ statusCode: 403, statusMessage: 'Permission denied by database security policy.' });
  }
  throw createError({ statusCode: 500, statusMessage: fallbackMessage });
}
