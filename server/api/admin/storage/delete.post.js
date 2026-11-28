import { readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import { deleteStorageRefs } from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const body = await readBody(event);
  const refs = Array.isArray(body?.refs) ? body.refs : body?.ref ? [body.ref] : [];
  await deleteStorageRefs(supabase, refs);
  return { ok: true };
});
