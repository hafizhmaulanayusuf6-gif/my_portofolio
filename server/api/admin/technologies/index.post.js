import { createError, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  syncAssetVisibility,
  toInt,
  validateHexColor,
  validateSlug,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const body = await readBody(event);

  const name = cleanString(body?.name, 100);
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Technology name is required.' });

  const slug = validateSlug(body?.slug || name, 'Technology slug');
  const category = cleanString(body?.category, 80) || 'Other tools';
  const iconName = cleanNullableString(body?.icon_name, 80);
  const color = validateHexColor(body?.color);
  const isPublished = Boolean(body?.is_published);
  const sortOrder = toInt(body?.sort_order, 0);

  // Check both name and slug explicitly so conflicts report the exact field and existing record
  const [nameConflictRes, slugConflictRes] = await Promise.all([
    supabase.from('technologies').select('id, name, slug').eq('name', name).maybeSingle(),
    supabase.from('technologies').select('id, name, slug').eq('slug', slug).maybeSingle(),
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

  const syncedIconUrl = await syncAssetVisibility(supabase, body?.icon_url, isPublished);

  const { data: created, error } = await supabase
    .from('technologies')
    .insert({
      name,
      slug,
      category,
      icon_name: iconName,
      icon_url: syncedIconUrl,
      color,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not create technology.', { entity: 'technology' });
  return { item: created };
});
