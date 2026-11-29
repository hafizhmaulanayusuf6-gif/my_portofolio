import { createError, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  syncAssetVisibility,
  syncTechnologyIconsVisibility,
  toInt,
  validateOptionalUrl,
  validateSlug,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const body = await readBody(event);

  const title = cleanString(body?.title, 180);
  if (!title) throw createError({ statusCode: 400, statusMessage: 'Project title is required.' });

  const slug = validateSlug(body?.slug || title, 'Project slug');
  const category = cleanString(body?.category, 100);
  if (!category) throw createError({ statusCode: 400, statusMessage: 'Category is required.' });

  const shortDescription = cleanNullableString(body?.short_description, 500);
  const description = cleanString(body?.description || shortDescription, 4000);
  if (!description) throw createError({ statusCode: 400, statusMessage: 'Project description is required.' });

  const isPublished = Boolean(body?.is_published);
  const isFeatured = Boolean(body?.is_featured);
  const projectStatus = cleanNullableString(body?.project_status, 60);
  const githubUrl = validateOptionalUrl(body?.github_url, 'GitHub URL');
  const liveUrl = validateOptionalUrl(body?.live_url, 'Live Demo URL');
  const sortOrder = toInt(body?.sort_order, 0);
  const imageAlt = cleanNullableString(body?.image_alt, 220) || `${title} project preview`;
  const categoryLabel = cleanNullableString(body?.category_label, 120) || category;

  const techIds = Array.isArray(body?.technology_ids)
    ? [...new Set(body.technology_ids.map((id) => String(id)).filter(Boolean))]
    : [];

  let techNames = [];
  if (techIds.length) {
    const techRes = await supabase.from('technologies').select('id, name').in('id', techIds);
    if (techRes.error) handleSupabaseError(techRes.error, 'Could not verify selected technologies.');
    techNames = (techRes.data || []).map((t) => t.name);
  }

  const syncedCover = await syncAssetVisibility(supabase, body?.cover_path, isPublished);

  const rawGallery = Array.isArray(body?.gallery) ? body.gallery : [];
  const syncedGallery = [];
  for (let i = 0; i < rawGallery.length; i += 1) {
    const entry = rawGallery[i];
    if (!entry?.storage_path) continue;
    const syncedPath = await syncAssetVisibility(supabase, entry.storage_path, isPublished);
    syncedGallery.push({
      storage_path: syncedPath,
      alt_text: cleanNullableString(entry.alt_text, 220) || `${title} screenshot ${i + 1}`,
      sort_order: i + 1,
    });
  }

  const { data: created, error } = await supabase
    .from('projects')
    .insert({
      title,
      slug,
      category,
      category_label: categoryLabel,
      short_description: shortDescription || description,
      description,
      project_status: projectStatus,
      github_url: githubUrl,
      live_url: liveUrl,
      demo_url: liveUrl,
      cover_path: syncedCover,
      thumbnail_url: syncedCover,
      image_alt: imageAlt,
      technologies: techNames,
      is_featured: isFeatured,
      is_published: isPublished,
      sort_order: sortOrder,
    })
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not create project.');

  if (techIds.length) {
    const relRes = await supabase
      .from('project_technologies')
      .insert(techIds.map((technology_id) => ({ project_id: created.id, technology_id })));
    if (relRes.error) handleSupabaseError(relRes.error, 'Project created, but linking technologies failed.');
    await syncTechnologyIconsVisibility(supabase, techIds);
  }

  if (syncedGallery.length) {
    const imgRes = await supabase
      .from('project_images')
      .insert(syncedGallery.map((img) => ({ ...img, project_id: created.id })));
    if (imgRes.error) handleSupabaseError(imgRes.error, 'Project created, but saving gallery images failed.');
  }

  return { item: created };
});
