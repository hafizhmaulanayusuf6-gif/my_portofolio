import { requirePortfolioAdmin } from '../../utils/supabase.js';
import { handleSupabaseError } from '../../utils/adminHelpers.js';

export default defineEventHandler(async (event) => {
  const { supabase } = await requirePortfolioAdmin(event);

  const [
    projectsTotal,
    projectsPublished,
    certificatesTotal,
    certificatesPublished,
    skillsTotal,
    technologiesTotal,
    experiencesTotal,
    recentProjectsRes,
    recentCertificatesRes,
  ] = await Promise.all([
    supabase.from('projects').select('id', { count: 'exact', head: true }),
    supabase.from('projects').select('id', { count: 'exact', head: true }).eq('is_published', true),
    supabase.from('certificates').select('id', { count: 'exact', head: true }),
    supabase.from('certificates').select('id', { count: 'exact', head: true }).eq('is_published', true),
    supabase.from('skills').select('id', { count: 'exact', head: true }),
    supabase.from('technologies').select('id', { count: 'exact', head: true }),
    supabase.from('experiences').select('id', { count: 'exact', head: true }),
    supabase
      .from('projects')
      .select('id, title, slug, category, project_status, is_featured, is_published, sort_order, updated_at')
      .order('updated_at', { ascending: false })
      .limit(5),
    supabase
      .from('certificates')
      .select('id, title, issuer, issue_date, document_type, is_featured, is_published, updated_at')
      .order('updated_at', { ascending: false })
      .limit(5),
  ]);

  for (const res of [projectsTotal, projectsPublished, certificatesTotal, certificatesPublished, skillsTotal, technologiesTotal, experiencesTotal, recentProjectsRes, recentCertificatesRes]) {
    if (res.error) handleSupabaseError(res.error, 'Could not load dashboard overview.');
  }

  const totalProj = projectsTotal.count ?? 0;
  const pubProj = projectsPublished.count ?? 0;
  const totalCert = certificatesTotal.count ?? 0;
  const pubCert = certificatesPublished.count ?? 0;

  return {
    counts: {
      projectsTotal: totalProj,
      projectsPublished: pubProj,
      projectsDraft: Math.max(0, totalProj - pubProj),
      certificatesTotal: totalCert,
      certificatesPublished: pubCert,
      skillsTotal: skillsTotal.count ?? 0,
      technologiesTotal: technologiesTotal.count ?? 0,
      experiencesTotal: experiencesTotal.count ?? 0,
    },
    recentProjects: recentProjectsRes.data || [],
    recentCertificates: recentCertificatesRes.data || [],
  };
});
