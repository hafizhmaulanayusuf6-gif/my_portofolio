import { createError, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  buildStorageObjectKey,
  handleSupabaseError,
  isTechnologyPubliclyVisible,
  PRIVATE_BUCKET,
  PUBLIC_BUCKET,
  resolvePublicAssetUrl,
  safeDeleteStorageRefs,
  slugify,
  validateHexColor,
} from '../../../utils/adminHelpers.js';
import { loadSimpleIconSvg, SIMPLE_ICONS_VERSION } from '../../../utils/simpleIconsCatalog.js';
import { sanitizeAndOptimizeSvg } from '../../../utils/svgSanitizer.js';

export default defineEventHandler(async (event) => {
  const { supabase, config } = await requirePortfolioAdmin(event);
  const body = await readBody(event);

  const slug = String(body?.slug || '').trim().toLowerCase();
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Simple Icons slug is required.' });
  }

  const technologyId = body?.technologyId ? String(body.technologyId).trim() : null;
  const requestedColor = body?.color ? validateHexColor(body.color) : null;

  let existingTech = null;
  let shouldBePublic = Boolean(body?.isPublished);

  if (technologyId) {
    const existingRes = await supabase
      .from('technologies')
      .select('id, slug, icon_url, is_published')
      .eq('id', technologyId)
      .maybeSingle();
    if (existingRes.error) {
      handleSupabaseError(existingRes.error, 'Could not load technology record.', { entity: 'technology' });
    }
    if (!existingRes.data) {
      throw createError({ statusCode: 404, statusMessage: 'Technology record not found.' });
    }
    existingTech = existingRes.data;
    shouldBePublic = await isTechnologyPubliclyVisible(supabase, existingTech.id, existingTech.is_published);
  }

  const { entry, rawSvg, source } = await loadSimpleIconSvg(slug);
  const fillColor = requestedColor || `#${entry.hex}`;
  const optimized = sanitizeAndOptimizeSvg(rawSvg, { fillColor });

  const storageSlug = slugify(body?.techSlug || existingTech?.slug || entry.slug) || entry.slug;
  const bucket = shouldBePublic ? PUBLIC_BUCKET : PRIVATE_BUCKET;
  const objectKey = buildStorageObjectKey('technologies', storageSlug, 'icon', 'svg');

  const uploadRes = await supabase.storage
    .from(bucket)
    .upload(objectKey, optimized.buffer, {
      contentType: 'image/svg+xml',
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadRes.error) {
    if (import.meta.dev) console.error('[icon-import]', uploadRes.error.message);
    const hint = /mime|content.?type/i.test(uploadRes.error.message || '')
      ? ' Ensure migration 005_technology_svg_assets.sql is applied so Supabase Storage allows image/svg+xml.'
      : '';
    throw createError({
      statusCode: 500,
      statusMessage: `Could not upload SVG icon to Supabase Storage.${hint}`,
    });
  }

  const ref = `${shouldBePublic ? 'public' : 'private'}:${objectKey}`;
  let previewUrl = resolvePublicAssetUrl(ref, config.url);
  if (!previewUrl) {
    const signed = await supabase.storage.from(bucket).createSignedUrl(objectKey, 600);
    previewUrl = signed.data?.signedUrl || null;
  }

  // When editing an existing technology, persist only icon fields without overwriting other edits
  let updatedRecord = null;
  if (existingTech) {
    const { data: updated, error: updateError } = await supabase
      .from('technologies')
      .update({
        icon_name: entry.slug,
        icon_url: ref,
        color: fillColor,
      })
      .eq('id', existingTech.id)
      .select('id, icon_name, icon_url, color')
      .single();

    if (updateError) {
      // Roll back newly uploaded orphan if DB update fails
      await supabase.storage.from(bucket).remove([objectKey]);
      handleSupabaseError(updateError, 'Icon uploaded, but updating the technology record failed.', { entity: 'technology' });
    }

    updatedRecord = updated;
    if (existingTech.icon_url && existingTech.icon_url !== ref) {
      await safeDeleteStorageRefs(supabase, [existingTech.icon_url]);
    }
  }

  return {
    ref,
    previewUrl,
    icon_name: entry.slug,
    title: entry.title,
    hex: entry.hex,
    color: fillColor,
    bytes: optimized.bytes,
    mime: 'image/svg+xml',
    source,
    version: SIMPLE_ICONS_VERSION,
    updatedRecord,
  };
});
