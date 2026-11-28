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
    .from('certificates')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('issue_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) handleSupabaseError(error, 'Could not load certificates.');

  const items = await Promise.all((data || []).map(async (row) => ({
    ...row,
    imagePreviewUrl: await resolveAdminPreview(supabase, row.image_path, config.url),
    documentPreviewUrl: await resolveAdminPreview(supabase, row.document_path, config.url),
  })));

  return { items };
});
