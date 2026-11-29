import { createError, getRouterParam, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  isTechnologyPubliclyVisible,
  safeDeleteStorageRefs,
  syncAssetVisibility,
  toInt,
  validateHexColor,
  validateSlug,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  const existingRes = await supabase.from('technologies').select('*').eq('id', id).maybeSingle();
  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load technology.', { entity: 'technology' });
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Technology not found.' });

  const isPublished = body?.is_published !== undefined ? Boolean(body.is_published) : Boolean(existing.is_published);
  const sortOrder = body?.sort_order !== undefined ? toInt(body.sort_order, existing.sort_order ?? 0) : existing.sort_order;

  if (body?.quickPatch === true) {
    const shouldBePublic = await isTechnologyPubliclyVisible(supabase, id, isPublished);
    const syncedIconUrl = await syncAssetVisibility(supabase, existing.icon_url, shouldBePublic);
    const { data: updated, error } = await supabase
      .from('technologies')
      .update({ is_published: isPublished, sort_order: sortOrder, icon_url: syncedIconUrl })
      .eq('id', id)
      .select('*')
      .single();
    if (error) handleSupabaseError(error, 'Could not update technology.', { entity: 'technology' });
    return { item: updated };
  }

  const name = cleanString(body?.name, 100);
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Technology name is required.' });

  const slug = validateSlug(body?.slug || name, 'Technology slug');
  const category = cleanString(body?.category, 80) || 'Other tools';
  const iconName = cleanNullableString(body?.icon_name, 80);
  const color = validateHexColor(body?.color);

  // Exclude the current record ID so editing without changing name/slug never self-conflicts
  const [nameConflictRes, slugConflictRes] = await Promise.all([
    supabase.from('technologies').select('id, name, slug').eq('name', name).neq('id', id).maybeSingle(),
    supabase.from('technologies').select('id, name, slug').eq('slug', slug).neq('id', id).maybeSingle(),
  ]);

  if (nameConflictRes.error) handleSupabaseError(nameConflictRes.error, 'Could not verify technology name.', { entity: 'technology' });
  if (slugConflictRes.error) handleSupabaseError(slugConflictRes.error, 'Could not verify technology slug.', { entity: 'technology' });

  if (nameConflictRes.data) {
    throw createError({
      statusCode: 409,
      statusMessage: `A technology named "${nameConflictRes.data.name}" already exists (slug: ${nameConflictRes.data.slug}).`,
      data: { field: 'name', existingId: nameConflictRes.data.id },
    });
  }

  if (slugConflictRes.data) {
    throw createError({
      statusCode: 409,
      statusMessage: `The slug "${slug}" is already used by "${slugConflictRes.data.name}".`,
      data: { field: 'slug', existingId: slugConflictRes.data.id },
    });
  }

  const shouldBePublic = await isTechnologyPubliclyVisible(supabase, id, isPublished);
  const syncedIconUrl = await syncAssetVisibility(supabase, body?.icon_url, shouldBePublic);

  const { data: updated, error } = await supabase
    .from('technologies')
    .update({
      name,
      slug,
      category,
      icon_name: iconName,
      icon_url: syncedIconUrl,
      color,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not update technology.', { entity: 'technology' });

  if (existing.icon_url && existing.icon_url !== syncedIconUrl) {
    await safeDeleteStorageRefs(supabase, [existing.icon_url]);
  }

  return { item: updated };
});
