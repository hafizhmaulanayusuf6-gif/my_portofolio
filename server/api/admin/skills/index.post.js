import { createError, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { cleanNullableString, cleanString, handleSupabaseError, toInt } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const body = await readBody(event);

  const name = cleanString(body?.name, 140);
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Skill name is required.' });

  const category = cleanString(body?.category, 100) || 'Frontend Development';
  const description = cleanNullableString(body?.description, 600);
  const iconName = cleanNullableString(body?.icon_name, 80);
  const isPublished = Boolean(body?.is_published);
  const sortOrder = toInt(body?.sort_order, 0);

  const { data: created, error } = await supabase
    .from('skills')
    .insert({
      name,
      category,
      description,
      icon: iconName,
      icon_name: iconName,
      is_visible: isPublished,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not create skill.');
  return { item: created };
});
