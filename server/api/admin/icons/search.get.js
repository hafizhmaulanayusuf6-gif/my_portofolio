import { getQuery } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { searchSimpleIcons, SIMPLE_ICONS_VERSION } from '../../../utils/simpleIconsCatalog.js';

export default defineEventHandler(async (event) => {
  await requirePortfolioAdmin(event);
  const query = getQuery(event);
  const q = String(query.q || '').trim().slice(0, 64);
  const limit = Math.min(Math.max(1, Number(query.limit) || 20), 20);

  if (q.length < 2) {
    return {
      query: q,
      items: [],
      count: 0,
      version: SIMPLE_ICONS_VERSION,
    };
  }

  const items = await searchSimpleIcons(q, limit);
  return {
    query: q,
    items,
    count: items.length,
    version: SIMPLE_ICONS_VERSION,
  };
});
