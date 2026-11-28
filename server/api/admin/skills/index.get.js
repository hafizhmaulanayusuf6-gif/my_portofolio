import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const { data, error } = await supabase
    .from('skills')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) handleSupabaseError(error, 'Could not load skills.');
  return { items: data || [] };
});
