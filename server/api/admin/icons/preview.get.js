import { createError, getQuery } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { validateHexColor } from '../../../utils/adminHelpers.js';
import { loadSimpleIconSvg, SIMPLE_ICONS_VERSION } from '../../../utils/simpleIconsCatalog.js';
import { sanitizeAndOptimizeSvg } from '../../../utils/svgSanitizer.js';

export default defineEventHandler(async (event) => {
  await requirePortfolioAdmin(event);
  const query = getQuery(event);
  const slug = String(query.slug || '').trim().toLowerCase();

  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Icon slug is required.' });
  }

  const customColor = query.color ? validateHexColor(String(query.color)) : null;
  const { entry, rawSvg, source } = await loadSimpleIconSvg(slug);
  const fillColor = customColor || `#${entry.hex}`;
  const optimized = sanitizeAndOptimizeSvg(rawSvg, { fillColor });

  return {
    title: entry.title,
    slug: entry.slug,
    hex: entry.hex,
    color: fillColor,
    bytes: optimized.bytes,
    source,
    version: SIMPLE_ICONS_VERSION,
    svgDataUrl: `data:image/svg+xml;base64,${optimized.buffer.toString('base64')}`,
  };
});
