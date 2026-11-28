import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const { error, count } = await supabase.from('experiences').delete({ count: 'exact' }).eq('id', id);
  if (error) handleSupabaseError(error, 'Could not delete experience.');
  if (count === 0) throw createError({ statusCode: 404, statusMessage: 'Experience not found.' });
  return { ok: true };
});
