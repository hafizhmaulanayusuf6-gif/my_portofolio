import { createError, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  syncAssetVisibility,
  toInt,
  validateOptionalDate,
  validateOptionalUrl,
  validateSlug,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const body = await readBody(event);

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
  const isFeatured = Boolean(body?.is_featured);
  const isPublished = Boolean(body?.is_published);
  const sortOrder = toInt(body?.sort_order, 0);

  const technologies = Array.isArray(body?.technologies)
    ? [...new Set(body.technologies.map((t) => cleanString(t, 60)).filter(Boolean))]
    : [];

  const syncedImage = await syncAssetVisibility(supabase, body?.image_path, isPublished);
  const syncedDoc = await syncAssetVisibility(supabase, body?.document_path, isPublished);
  const documentType = syncedDoc ? 'pdf' : syncedImage ? 'image' : null;

  const { data: created, error } = await supabase
    .from('certificates')
    .insert({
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
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not create certificate.');
  return { item: created };
});
