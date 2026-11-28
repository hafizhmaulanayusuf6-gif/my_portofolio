import { createError, getQuery } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { parseAssetRef, resolvePublicAssetUrl } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase, config } = await requirePortfolioAdmin(event);
  const query = getQuery(event);
  const ref = String(query.ref || '').trim();

  if (!ref) {
    throw createError({ statusCode: 400, statusMessage: 'Missing ref parameter.' });
  }

  const parsed = parseAssetRef(ref);
  if (!parsed) return { url: null };
  if (parsed.type === 'external') return { url: parsed.key };

  const publicUrl = resolvePublicAssetUrl(ref, config.url);
  if (publicUrl) return { url: publicUrl };

  const { data, error } = await supabase.storage
    .from(parsed.bucket)
    .createSignedUrl(parsed.key, 600);

  if (error || !data?.signedUrl) {
    throw createError({ statusCode: 404, statusMessage: 'Unable to generate preview URL for this asset.' });
  }

  return { url: data.signedUrl };
});
