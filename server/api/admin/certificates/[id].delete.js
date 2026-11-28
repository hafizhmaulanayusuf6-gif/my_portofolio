import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { deleteStorageRefs, handleSupabaseError } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');

  const existingRes = await supabase
    .from('certificates')
    .select('id, image_path, document_path')
    .eq('id', id)
    .maybeSingle();

  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load certificate.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Certificate not found.' });

  const { error } = await supabase.from('certificates').delete().eq('id', id);
  if (error) handleSupabaseError(error, 'Could not delete certificate.');

  const refs = [existing.image_path, existing.document_path].filter(Boolean);
  if (refs.length) {
    await deleteStorageRefs(supabase, refs);
  }

  return { ok: true };
});
