import { createError, setResponseHeader } from 'h3';
import { createPublicSupabaseClient, getSupabaseConfig } from '../utils/supabase.js';
import { resolvePublicAssetUrl } from '../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  // Always serve fresh published content after admin updates
  setResponseHeader(event, 'Cache-Control', 'no-cache, max-age=0, must-revalidate');

  const config = getSupabaseConfig(event);
  if (!config.configured) {
    // App composable supplies local fallback from ~/data/portfolio.js without crossing the Nitro/app boundary
    return {
      source: 'local-fallback',
      configured: false,
    };
  }

  const supabase = createPublicSupabaseClient(event);
  const [projectsRes, technologiesRes, skillsRes, certificatesRes, experiencesRes] = await Promise.all([
    supabase
      .from('projects')
      .select(`
        id, slug, title, category, category_label, short_description, description,
        project_status, github_url, live_url, demo_url, cover_path, thumbnail_url,
        image_alt, image_width, image_height, technologies, is_featured, is_published, sort_order,
        project_technologies ( technologies ( id, name, sort_order ) ),
        project_images ( id, storage_path, alt_text, sort_order )
      `)
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase
      .from('technologies')
      .select('id, name, slug, category, icon_name, icon_url, color, sort_order, is_published')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('skills')
      .select('id, name, category, description, icon_name, icon, sort_order, is_published')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('certificates')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('issue_date', { ascending: false, nullsFirst: false }),
    supabase
      .from('experiences')
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('start_date', { ascending: false, nullsFirst: false }),
  ]);

  if (projectsRes.error) {
    if (import.meta.dev) console.error('[portfolio-api]', projectsRes.error.message);
    throw createError({ statusCode: 502, statusMessage: 'Could not load portfolio data from Supabase.' });
  }

  const projects = (projectsRes.data || []).map((project, index) => {
    const linkedTechs = (project.project_technologies || [])
      .map((entry) => entry.technologies)
      .filter(Boolean)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((t) => t.name);

    const gallery = (project.project_images || [])
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((img) => resolvePublicAssetUrl(img.storage_path, config.url))
      .filter(Boolean);

    const coverRef = project.cover_path || project.thumbnail_url || null;

    return {
      id: project.slug || project.id,
      slug: project.slug || String(project.id),
      title: project.title,
      description: project.short_description || project.description,
      fullDescription: project.description,
      category: project.category,
      categoryLabel: project.category_label || project.category,
      status: project.project_status || null,
      coverImage: resolvePublicAssetUrl(coverRef, config.url),
      imageAlt: project.image_alt || `${project.title} project preview`,
      imageWidth: project.image_width || 1280,
      imageHeight: project.image_height || 800,
      gallery,
      technologies: linkedTechs.length ? linkedTechs : (project.technologies || []),
      githubUrl: project.github_url || '',
      liveUrl: project.live_url || project.demo_url || null,
      featured: Boolean(project.is_featured),
      published: Boolean(project.is_published),
      order: project.sort_order ?? index + 1,
    };
  });

  // Respect genuine empty remote tables (never silently overwrite valid empty DB state with stale local rows)
  const technologies = technologiesRes.error
    ? []
    : (technologiesRes.data || []).map((tech) => ({
        id: tech.id,
        name: tech.name,
        slug: tech.slug,
        category: tech.category || 'Other tools',
        icon: tech.icon_name || '',
        iconUrl: resolvePublicAssetUrl(tech.icon_url, config.url),
        color: tech.color || null,
        order: tech.sort_order ?? 0,
      }));

  const skills = skillsRes.error
    ? []
    : (skillsRes.data || []).map((skill) => ({
        id: skill.id,
        name: skill.name,
        category: skill.category || 'Frontend Development',
        description: skill.description || '',
        icon: skill.icon_name || skill.icon || '',
        order: skill.sort_order ?? 0,
      }));

  const certificates = certificatesRes.error
    ? []
    : (certificatesRes.data || []).map((cert, index) => ({
        id: cert.slug || cert.id,
        slug: cert.slug || String(cert.id),
        title: cert.title,
        issuer: cert.issuer || '',
        issueDate: cert.issue_date || null,
        expiryDate: cert.expiry_date || null,
        credentialId: cert.credential_id || null,
        credentialUrl: cert.credential_url || null,
        imageUrl: resolvePublicAssetUrl(cert.image_path, config.url),
        fileUrl: resolvePublicAssetUrl(cert.document_path, config.url),
        fileType: cert.document_type || (cert.document_path ? 'pdf' : 'image'),
        description: cert.description || '',
        technologies: cert.technologies || [],
        featured: Boolean(cert.is_featured),
        published: Boolean(cert.is_published),
        order: cert.sort_order ?? index + 1,
      }));

  const experience = experiencesRes.error
    ? []
    : (experiencesRes.data || []).map((exp) => ({
        id: exp.id,
        title: exp.title,
        organization: exp.organization || '',
        description: exp.description || '',
        startDate: exp.start_date || null,
        endDate: exp.is_current ? null : (exp.end_date || null),
        isCurrent: Boolean(exp.is_current),
        location: exp.location || '',
        order: exp.sort_order ?? 0,
      }));

  return {
    source: 'supabase',
    configured: true,
    projects,
    technologies,
    skills,
    certificates,
    experience,
  };
});
