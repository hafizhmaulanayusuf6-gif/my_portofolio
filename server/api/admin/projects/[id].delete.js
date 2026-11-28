import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { deleteStorageRefs, handleSupabaseError } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');

  const existingRes = await supabase
    .from('projects')
    .select('id, cover_path, thumbnail_url, project_images ( storage_path )')
    .eq('id', id)
    .maybeSingle();

  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load project for deletion.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Project not found.' });

  const refsToDelete = [
    existing.cover_path,
    existing.thumbnail_url,
    ...(existing.project_images || []).map((img) => img.storage_path),
  ].filter(Boolean);

  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) handleSupabaseError(error, 'Could not delete project.');

  // Delete Storage files only after DB deletion succeeded
  if (refsToDelete.length) {
    await deleteStorageRefs(supabase, refsToDelete);
  }

  return { ok: true };
});
