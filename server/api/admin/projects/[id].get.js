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
    .from('projects')
    .select(`
      *,
      project_technologies ( technology_id ),
      project_images ( id, storage_path, alt_text, sort_order )
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) handleSupabaseError(error, 'Could not load project.');
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Project not found.' });

  const coverRef = data.cover_path || data.thumbnail_url || null;
  const coverPreviewUrl = await resolveAdminPreview(supabase, coverRef, config.url);

  const sortedGallery = (data.project_images || [])
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const gallery = await Promise.all(sortedGallery.map(async (img) => ({
    id: img.id,
    storage_path: img.storage_path,
    alt_text: img.alt_text || '',
    sort_order: img.sort_order ?? 0,
    previewUrl: await resolveAdminPreview(supabase, img.storage_path, config.url),
  })));

  return {
    item: {
      ...data,
      cover_path: coverRef,
      coverPreviewUrl,
      live_url: data.live_url || data.demo_url || '',
      short_description: data.short_description || data.description || '',
      technology_ids: (data.project_technologies || []).map((entry) => entry.technology_id),
      gallery,
    },
  };
});
