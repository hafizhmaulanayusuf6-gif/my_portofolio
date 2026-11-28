import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const { data, error } = await supabase.from('skills').select('*').eq('id', id).maybeSingle();
  if (error) handleSupabaseError(error, 'Could not load skill.');
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Skill not found.' });
  return { item: data };
});
