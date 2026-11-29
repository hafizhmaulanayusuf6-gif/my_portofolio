import { createError, readMultipartFormData } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  buildStorageObjectKey,
  PRIVATE_BUCKET,
  PUBLIC_BUCKET,
  resolvePublicAssetUrl,
  validateHexColor,
  validateUploadBuffer,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase, config } = await requirePortfolioAdmin(event);
  const parts = await readMultipartFormData(event);

  if (!parts || !parts.length) {
    throw createError({ statusCode: 400, statusMessage: 'No file data received.' });
  }

  const filePart = parts.find((part) => part.name === 'file' && part.data);
  if (!filePart) {
    throw createError({ statusCode: 400, statusMessage: 'Missing uploaded file field.' });
  }

  const getField = (name, fallback = '') => {
    const part = parts.find((item) => item.name === name);
    return part?.data ? part.data.toString('utf8').trim() : fallback;
  };

  const folder = getField('folder', 'projects');
  const slug = getField('slug', 'item');
  const prefix = getField('prefix', 'file');
  const kind = getField('kind', 'image');
  const isPublished = getField('isPublished', 'false') === 'true';
  const fillColor = getField('color', '') ? validateHexColor(getField('color', '')) : null;

  // Restrict SVG uploads strictly to the technologies icon folder
  if (kind === 'svg' && folder !== 'technologies') {
    throw createError({ statusCode: 400, statusMessage: 'SVG uploads are only permitted for technology icons.' });
  }

  const detected = validateUploadBuffer(filePart.data, filePart.type, kind, { fillColor });
  const uploadPayload = detected.sanitizedBuffer || filePart.data;
  const bucket = isPublished ? PUBLIC_BUCKET : PRIVATE_BUCKET;
  const objectKey = buildStorageObjectKey(folder, slug, prefix, detected.ext);

  const { error } = await supabase.storage
    .from(bucket)
    .upload(objectKey, uploadPayload, {
      contentType: detected.mime,
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    if (import.meta.dev) console.error('[storage-upload]', error.message);
    const hint = detected.isSvg && /mime|content.?type/i.test(error.message || '')
      ? ' Apply migration 005_technology_svg_assets.sql to allow image/svg+xml in Storage.'
      : '';
    throw createError({ statusCode: 500, statusMessage: `Could not upload file to Supabase Storage.${hint}` });
  }

  const ref = `${isPublished ? 'public' : 'private'}:${objectKey}`;
  let previewUrl = resolvePublicAssetUrl(ref, config.url);

  if (!previewUrl) {
    const signed = await supabase.storage.from(bucket).createSignedUrl(objectKey, 600);
    previewUrl = signed.data?.signedUrl || null;
  }

  return {
    ref,
    previewUrl,
    mime: detected.mime,
    ext: detected.ext,
    bytes: detected.bytes ?? uploadPayload.length,
    isPdf: detected.isPdf,
    isSvg: Boolean(detected.isSvg),
  };
});
