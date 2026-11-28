import { createError, getRouterParam, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  deleteStorageRefs,
  handleSupabaseError,
  syncAssetVisibility,
  toInt,
  validateOptionalDate,
  validateOptionalUrl,
  validateSlug,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  const existingRes = await supabase.from('certificates').select('*').eq('id', id).maybeSingle();
  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load certificate.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Certificate not found.' });

  const isPublished = body?.is_published !== undefined ? Boolean(body.is_published) : Boolean(existing.is_published);
  const isFeatured = body?.is_featured !== undefined ? Boolean(body.is_featured) : Boolean(existing.is_featured);
  const sortOrder = body?.sort_order !== undefined ? toInt(body.sort_order, existing.sort_order ?? 0) : existing.sort_order;

  if (body?.quickPatch === true) {
    const syncedImage = await syncAssetVisibility(supabase, existing.image_path, isPublished);
    const syncedDoc = await syncAssetVisibility(supabase, existing.document_path, isPublished);
    const { data: updated, error } = await supabase
      .from('certificates')
      .update({
        is_published: isPublished,
        is_featured: isFeatured,
        sort_order: sortOrder,
        image_path: syncedImage,
        document_path: syncedDoc,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) handleSupabaseError(error, 'Could not update certificate.');
    return { item: updated };
  }

  const title = cleanString(body?.title, 200);
  if (!title) throw createError({ statusCode: 400, statusMessage: 'Certificate title is required.' });

  const issuer = cleanString(body?.issuer, 160);
  if (!issuer) throw createError({ statusCode: 400, statusMessage: 'Issuing organization is required.' });

  const slug = validateSlug(body?.slug || title, 'Certificate slug');
  const issueDate = validateOptionalDate(body?.issue_date, 'Issue date');
  const expiryDate = validateOptionalDate(body?.expiry_date, 'Expiry date');

  if (issueDate && expiryDate && expiryDate < issueDate) {
    throw createError({ statusCode: 400, statusMessage: 'Expiry date cannot be earlier than issue date.' });
  }

  const credentialId = cleanNullableString(body?.credential_id, 140);
  const credentialUrl = validateOptionalUrl(body?.credential_url, 'Credential verification URL');
  const description = cleanNullableString(body?.description, 2000);
  const technologies = Array.isArray(body?.technologies)
    ? [...new Set(body.technologies.map((t) => cleanString(t, 60)).filter(Boolean))]
    : [];

  const syncedImage = await syncAssetVisibility(supabase, body?.image_path, isPublished);
  const syncedDoc = await syncAssetVisibility(supabase, body?.document_path, isPublished);
  const documentType = syncedDoc ? 'pdf' : syncedImage ? 'image' : null;

  const { data: updated, error } = await supabase
    .from('certificates')
    .update({
      slug,
      title,
      issuer,
      issue_date: issueDate,
      expiry_date: expiryDate,
      credential_id: credentialId,
      credential_url: credentialUrl,
      description,
      image_path: syncedImage,
      document_path: syncedDoc,
      document_type: documentType,
      technologies,
      is_featured: isFeatured,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not update certificate.');

  const retained = new Set([syncedImage, syncedDoc].filter(Boolean));
  const stale = [existing.image_path, existing.document_path].filter((ref) => ref && !retained.has(ref));
  if (stale.length) {
    await deleteStorageRefs(supabase, stale);
  }

  return { item: updated };
});
