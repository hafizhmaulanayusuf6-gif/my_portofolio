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

  const { data, error } = await supabase.from('certificates').select('*').eq('id', id).maybeSingle();
  if (error) handleSupabaseError(error, 'Could not load certificate.');
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Certificate not found.' });

  return {
    item: {
      ...data,
      imagePreviewUrl: await resolveAdminPreview(supabase, data.image_path, config.url),
      documentPreviewUrl: await resolveAdminPreview(supabase, data.document_path, config.url),
    },
  };
});
