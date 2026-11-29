import { createError, getQuery, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError, safeDeleteStorageRefs } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const query = getQuery(event);
  const confirmUnlink = query.confirmUnlink === 'true';

  const existingRes = await supabase
    .from('technologies')
    .select('id, name, slug, icon_url, project_technologies ( project_id, projects ( title ) )')
    .eq('id', id)
    .maybeSingle();

  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not inspect technology links.', { entity: 'technology' });
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Technology not found.' });

  const linked = (existing.project_technologies || []).map((entry) => entry.projects?.title).filter(Boolean);
  if (linked.length > 0 && !confirmUnlink) {
    throw createError({
      statusCode: 409,
      statusMessage: `This technology is linked to ${linked.length} project(s): ${linked.join(', ')}. Confirm unlinking to delete it.`,
    });
  }

  // Return deleted rows explicitly so silent 0-row deletes (e.g. RLS denial) are caught
  const { data: deletedRows, error } = await supabase
    .from('technologies')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) handleSupabaseError(error, 'Could not delete technology.', { entity: 'technology' });

  if (!deletedRows || deletedRows.length === 0) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Technology was not deleted from the database. Check administrator DELETE permissions and RLS policies.',
    });
  }

  if (existing.icon_url) {
    await safeDeleteStorageRefs(supabase, [existing.icon_url]);
  }

  return {
    ok: true,
    deletedId: deletedRows[0].id,
    unlinkedProjects: linked.length,
  };
});
