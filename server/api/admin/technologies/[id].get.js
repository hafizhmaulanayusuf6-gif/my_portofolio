import { createError, getRouterParam } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { handleSupabaseError, parseAssetRef, resolvePublicAssetUrl } from '../../../utils/adminHelpers.js';

async function resolveAdminPreview(supabase, ref, supabaseUrl) {
  const parsed = parseAssetRef(ref);
  if (!parsed) return null;
  if (parsed.type === 'external') return parsed.key;
  const pub = resolvePublicAssetUrl(ref, supabaseUrl);
  if (pub) return pub;
  const { data } = await supabase.storage.from(parsed.bucket).createSignedUrl(parsed.key, 600);
  return data?.signedUrl || null;
}

export default defineEventHandler(async (event) => {
  const { supabase, config } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');

  const { data, error } = await supabase
    .from('technologies')
    .select('*, project_technologies ( project_id, projects ( id, title ) )')
    .eq('id', id)
    .maybeSingle();

  if (error) handleSupabaseError(error, 'Could not load technology.');
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Technology not found.' });

  const linkedProjects = (data.project_technologies || []).map((entry) => entry.projects).filter(Boolean);
  return {
    item: {
      ...data,
      iconPreviewUrl: await resolveAdminPreview(supabase, data.icon_url, config.url),
      project_count: linkedProjects.length,
      linked_project_titles: linkedProjects.map((p) => p.title),
    },
  };
});
