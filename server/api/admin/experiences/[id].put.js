import { createError, getRouterParam, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  toInt,
  validateOptionalDate,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  const existingRes = await supabase.from('experiences').select('*').eq('id', id).maybeSingle();
  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load experience.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Experience not found.' });

  const isPublished = body?.is_published !== undefined ? Boolean(body.is_published) : Boolean(existing.is_published);
  const sortOrder = body?.sort_order !== undefined ? toInt(body.sort_order, existing.sort_order ?? 0) : existing.sort_order;

  if (body?.quickPatch === true) {
    const { data: updated, error } = await supabase
      .from('experiences')
      .update({ is_published: isPublished, sort_order: sortOrder })
      .eq('id', id)
      .select('*')
      .single();
    if (error) handleSupabaseError(error, 'Could not update experience.');
    return { item: updated };
  }

  const title = cleanString(body?.title, 180);
  if (!title) throw createError({ statusCode: 400, statusMessage: 'Experience title is required.' });

  const description = cleanString(body?.description, 2000);
  if (!description) throw createError({ statusCode: 400, statusMessage: 'Experience description is required.' });

  const organization = cleanNullableString(body?.organization, 180);
  const location = cleanNullableString(body?.location, 140);
  const isCurrent = Boolean(body?.is_current);
  const startDate = validateOptionalDate(body?.start_date, 'Start date');
  const endDate = isCurrent ? null : validateOptionalDate(body?.end_date, 'End date');

  if (!isCurrent && startDate && endDate && endDate < startDate) {
    throw createError({ statusCode: 400, statusMessage: 'End date cannot be earlier than start date.' });
  }

  const { data: updated, error } = await supabase
    .from('experiences')
    .update({
      title,
      organization,
      description,
      start_date: startDate,
      end_date: endDate,
      is_current: isCurrent,
      location,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not update experience.');
  return { item: updated };
});
