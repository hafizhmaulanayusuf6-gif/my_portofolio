import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError, safeDeleteStorageRefs, syncTechnologyIconsVisibility } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');

  const existingRes = await supabase
    .from('projects')
    .select('id, cover_path, thumbnail_url, project_images ( storage_path ), project_technologies ( technology_id )')
    .eq('id', id)
    .maybeSingle();

  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load project for deletion.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Project not found.' });

  const linkedTechIds = (existing.project_technologies || []).map((row) => row.technology_id).filter(Boolean);
  const refsToDelete = [
    existing.cover_path,
    existing.thumbnail_url,
    ...(existing.project_images || []).map((img) => img.storage_path),
  ].filter(Boolean);

  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) handleSupabaseError(error, 'Could not delete project.');

  // Delete Storage files only after DB deletion succeeded, and demote draft-only tech icons if unlinked
  if (refsToDelete.length) {
    await safeDeleteStorageRefs(supabase, refsToDelete);
  }
  if (linkedTechIds.length) {
    await syncTechnologyIconsVisibility(supabase, linkedTechIds);
  }

  return { ok: true };
});
