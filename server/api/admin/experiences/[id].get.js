import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const { data, error } = await supabase.from('experiences').select('*').eq('id', id).maybeSingle();
  if (error) handleSupabaseError(error, 'Could not load experience.');
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Experience not found.' });
  return { item: data };
});
