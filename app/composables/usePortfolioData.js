import { portfolioData } from '~/data/portfolio.js';

export function usePortfolioData() {
  const requestFetch = useRequestFetch();

  return useAsyncData('portfolio-content', async () => {
    const response = await requestFetch('/api/portfolio');
    if (!response || response.source === 'local-fallback') {
      return {
        source: 'local-fallback',
        ...portfolioData,
      };
    }

    return {
      ...portfolioData,
      source: response.source || 'supabase',
      profile: response.profile || portfolioData.profile,
      process: response.process || portfolioData.process,
      projects: Array.isArray(response.projects) ? response.projects : portfolioData.projects,
      technologies: Array.isArray(response.technologies) ? response.technologies : null,
      skills: Array.isArray(response.skills) ? response.skills : portfolioData.skills,
      certificates: Array.isArray(response.certificates) ? response.certificates : portfolioData.certificates,
      experience: Array.isArray(response.experience) ? response.experience : portfolioData.experience,
    };
  }, {
    default: () => portfolioData,
    // Always fetch fresh published records after admin updates
    getCachedData: () => undefined,
  });
}
