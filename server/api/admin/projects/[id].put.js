import { createError, getRouterParam, readBody } from 'h3';
import { requirePortfolioAdmin } from '../../../utils/supabase.js';
import {
  cleanNullableString,
  cleanString,
  handleSupabaseError,
  safeDeleteStorageRefs,
  syncAssetVisibility,
  syncTechnologyIconsVisibility,
  toInt,
  validateOptionalUrl,
  validateSlug,
} from '../../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);
  const id = getRouterParam(event, 'id');
  const body = await readBody(event);

  const existingRes = await supabase
    .from('projects')
    .select('*, project_images ( id, storage_path, alt_text, sort_order ), project_technologies ( technology_id )')
    .eq('id', id)
    .maybeSingle();

  if (existingRes.error) handleSupabaseError(existingRes.error, 'Could not load existing project.');
  const existing = existingRes.data;
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Project not found.' });

  const oldTechIds = (existing.project_technologies || []).map((row) => row.technology_id).filter(Boolean);

  const isQuickPatch = body?.quickPatch === true;
  const isPublished = body?.is_published !== undefined ? Boolean(body.is_published) : Boolean(existing.is_published);
  const isFeatured = body?.is_featured !== undefined ? Boolean(body.is_featured) : Boolean(existing.is_featured);
  const sortOrder = body?.sort_order !== undefined ? toInt(body.sort_order, existing.sort_order ?? 0) : existing.sort_order;

  const oldCover = existing.cover_path || existing.thumbnail_url || null;
  const oldGalleryPaths = (existing.project_images || []).map((img) => img.storage_path).filter(Boolean);

  if (isQuickPatch) {
    const syncedCover = await syncAssetVisibility(supabase, oldCover, isPublished);
    const updatedGallery = [];
    for (const img of existing.project_images || []) {
      const nextPath = await syncAssetVisibility(supabase, img.storage_path, isPublished);
      updatedGallery.push({ id: img.id, storage_path: nextPath });
    }

    const { data: updated, error } = await supabase
      .from('projects')
      .update({
        is_published: isPublished,
        is_featured: isFeatured,
        sort_order: sortOrder,
        cover_path: syncedCover,
        thumbnail_url: syncedCover,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) handleSupabaseError(error, 'Could not update project.');

    for (const img of updatedGallery) {
      await supabase.from('project_images').update({ storage_path: img.storage_path }).eq('id', img.id);
    }

    if (oldTechIds.length) {
      await syncTechnologyIconsVisibility(supabase, oldTechIds);
    }

    return { item: updated };
  }

  const title = cleanString(body?.title, 180);
  if (!title) throw createError({ statusCode: 400, statusMessage: 'Project title is required.' });

  const slug = validateSlug(body?.slug || title, 'Project slug');
  const category = cleanString(body?.category, 100);
  if (!category) throw createError({ statusCode: 400, statusMessage: 'Category is required.' });

  const shortDescription = cleanNullableString(body?.short_description, 500);
  const description = cleanString(body?.description || shortDescription, 4000);
  if (!description) throw createError({ statusCode: 400, statusMessage: 'Project description is required.' });

  const projectStatus = cleanNullableString(body?.project_status, 60);
  const githubUrl = validateOptionalUrl(body?.github_url, 'GitHub URL');
  const liveUrl = validateOptionalUrl(body?.live_url, 'Live Demo URL');
  const imageAlt = cleanNullableString(body?.image_alt, 220) || `${title} project preview`;
  const categoryLabel = cleanNullableString(body?.category_label, 120) || category;

  const techIds = Array.isArray(body?.technology_ids)
    ? [...new Set(body.technology_ids.map((item) => String(item)).filter(Boolean))]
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

  const { data: updated, error } = await supabase
    .from('projects')
    .update({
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
    .eq('id', id)
    .select('*')
    .single();

  if (error) handleSupabaseError(error, 'Could not update project.');

  // Replace project_technologies join rows
  const delTechRes = await supabase.from('project_technologies').delete().eq('project_id', id);
  if (delTechRes.error) handleSupabaseError(delTechRes.error, 'Could not update project technologies.');
  if (techIds.length) {
    const insTechRes = await supabase
      .from('project_technologies')
      .insert(techIds.map((technology_id) => ({ project_id: id, technology_id })));
    if (insTechRes.error) handleSupabaseError(insTechRes.error, 'Could not link project technologies.');
  }

  // Replace project_images rows
  const delImgRes = await supabase.from('project_images').delete().eq('project_id', id);
  if (delImgRes.error) handleSupabaseError(delImgRes.error, 'Could not update project gallery.');
  if (syncedGallery.length) {
    const insImgRes = await supabase
      .from('project_images')
      .insert(syncedGallery.map((img) => ({ ...img, project_id: id })));
    if (insImgRes.error) handleSupabaseError(insImgRes.error, 'Could not save project gallery.');
  }

  // Clean up superseded Storage files ONLY after DB commit succeeded
  const retainedRefs = new Set([syncedCover, ...syncedGallery.map((img) => img.storage_path)].filter(Boolean));
  const staleRefs = [oldCover, ...oldGalleryPaths].filter((ref) => ref && !retainedRefs.has(ref));
  if (staleRefs.length) {
    await safeDeleteStorageRefs(supabase, staleRefs);
  }

  const affectedTechIds = [...new Set([...oldTechIds, ...techIds])];
  if (affectedTechIds.length) {
    await syncTechnologyIconsVisibility(supabase, affectedTechIds);
  }

  return { item: updated };
});
