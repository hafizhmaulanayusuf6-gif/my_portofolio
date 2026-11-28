import { createError, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  slugify,
  toInt,
  validateOptionalDate,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const body = await readBody(event);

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

  const isPublished = Boolean(body?.is_published);
  const sortOrder = toInt(body?.sort_order, 0);
  const slug = cleanNullableString(body?.slug, 100) ? slugify(body.slug) : `${slugify(title)}-${Date.now().toString(36)}`;

  const { data: created, error } = await supabase
    .from('experiences')
    .insert({
      slug,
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
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not create experience.');
  return { item: created };
});
