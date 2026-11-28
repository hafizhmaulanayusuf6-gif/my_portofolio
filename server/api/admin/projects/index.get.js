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

  const { data, error } = await supabase
    .from('projects')
    .select(`
      id, slug, title, category, category_label, short_description, description,
      project_status, github_url, live_url, demo_url, cover_path, thumbnail_url,
      image_alt, is_featured, is_published, sort_order, technologies, created_at, updated_at,
      project_technologies ( technology_id, technologies ( id, name, slug ) ),
      project_images ( id, storage_path, alt_text, sort_order )
    `)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) handleSupabaseError(error, 'Could not load projects.');

  const items = await Promise.all((data || []).map(async (row) => {
    const coverRef = row.cover_path || row.thumbnail_url || null;
    const coverPreviewUrl = await resolveAdminPreview(supabase, coverRef, config.url);
    const linkedTechs = (row.project_technologies || [])
      .map((entry) => entry.technologies)
      .filter(Boolean);
    const gallery = (row.project_images || [])
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    return {
      ...row,
      cover_path: coverRef,
      coverPreviewUrl,
      live_url: row.live_url || row.demo_url || null,
      technology_ids: linkedTechs.map((t) => t.id),
      technology_names: linkedTechs.length ? linkedTechs.map((t) => t.name) : (row.technologies || []),
      gallery_count: gallery.length,
    };
  }));

  return { items };
});
