import { createError, getRouterParam, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { cleanNullableString, cleanString, handleSupabaseError, toInt } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  const existingRes = await supabase.from('skills').select('*').eq('id', id).maybeSingle();
  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load skill.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Skill not found.' });

  const isPublished = body?.is_published !== undefined ? Boolean(body.is_published) : Boolean(existing.is_published);
  const sortOrder = body?.sort_order !== undefined ? toInt(body.sort_order, existing.sort_order ?? 0) : existing.sort_order;

  if (body?.quickPatch === true) {
    const { data: updated, error } = await supabase
      .from('skills')
      .update({ is_published: isPublished, is_visible: isPublished, sort_order: sortOrder })
      .eq('id', id)
      .select('*')
      .single();
    if (error) handleSupabaseError(error, 'Could not update skill.');
    return { item: updated };
  }

  const name = cleanString(body?.name, 140);
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Skill name is required.' });

  const category = cleanString(body?.category, 100) || 'Frontend Development';
  const description = cleanNullableString(body?.description, 600);
  const iconName = cleanNullableString(body?.icon_name, 80);

  const { data: updated, error } = await supabase
    .from('skills')
    .update({
      name,
      category,
      description,
      icon: iconName,
      icon_name: iconName,
      is_visible: isPublished,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not update skill.');
  return { item: updated };
});
