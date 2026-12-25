<script setup>
import { portfolioData } from '~/data/portfolio.js';

const runtimeConfig = useRuntimeConfig();
const { data, pending, error } = await usePortfolioData();
useScrollReveal();
const content = computed(() => data.value || portfolioData);
const activeCertificate = ref(null);

const certificates = computed(() => {
  const list = content.value.certificates || [];
  return list
    .filter((item) => item.published !== false)
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
});

const siteUrl = String(runtimeConfig.public?.siteUrl || 'https://fizzdev.vercel.app').replace(/\/+$/, '');
const ogImageUrl = `${siteUrl}/og-image.png`;

useSeoMeta({
  title: 'Certificates & Learning | Hafizh Maulana Yusuf',
  description: 'Verified course completions, certificates, and technical learning milestones of Hafizh Maulana Yusuf.',
  ogTitle: 'Certificates & Learning | Hafizh Maulana Yusuf',
  ogDescription: 'Verified course completions, certificates, and technical learning milestones.',
  ogType: 'website',
  ogUrl: `${siteUrl}/certificates`,
  ogImage: ogImageUrl,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  twitterTitle: 'Certificates & Learning | Hafizh Maulana Yusuf',
  twitterDescription: 'Verified course completions, certificates, and technical learning milestones.',
  twitterImage: ogImageUrl,
});
</script>

<template>
  <main id="main-content" class="page-main">
    <section class="container projects-intro" aria-labelledby="certificates-title">
      <div class="projects-intro-inner">
        <NuxtLink class="back-link" to="/#certificates">Back to certificates</NuxtLink>
        <p class="section-kicker certificates-eyebrow">CERTIFICATIONS</p>
        <h1 id="certificates-title">Certificates &amp; Learning</h1>
        <p>Verified course completions, technical milestones, and continuous learning records from my software development journey.</p>
      </div>
    </section>

    <section class="container certificates-results" aria-label="Certificate collection">
      <h2 class="visually-hidden">Certificate list</h2>
      <p v-if="error" class="status-message" role="alert">
        Online portfolio data could not be loaded. Showing saved records instead.
      </p>

      <div v-if="pending" class="certificates-grid" role="status" aria-busy="true" aria-label="Loading certificates">
        <div v-for="n in 3" :key="n" class="skeleton-card">
          <div class="skeleton-block skeleton-media-cert" />
          <div class="skeleton-card-body">
            <div class="skeleton-block skeleton-line-sm" />
            <div class="skeleton-block skeleton-line-lg" />
            <div class="skeleton-block skeleton-line-md" />
          </div>
        </div>
      </div>

      <div v-else-if="!certificates.length" class="certificates-empty" role="status">
        <div class="certificates-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <rect x="4" y="4.5" width="16" height="11.5" rx="1.5" stroke="currentColor" stroke-width="1.7" />
            <path d="M8 9h8M8 12.2h5M15.5 16v4l-2-1.2-2 1.2v-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>
        <div class="certificates-empty-copy">
          <h3>Certificates will be added soon.</h3>
          <p>Verified course certificates and credentials will appear here once uploaded.</p>
        </div>
        <NuxtLink class="button button-secondary certificates-empty-action" to="/projects">
          Explore my projects
        </NuxtLink>
      </div>

      <div v-else class="certificates-grid">
        <CertificatesCertificateCard
          v-for="(certificate, index) in certificates"
          :key="certificate.id"
          :certificate="certificate"
          data-reveal
          :style="{ '--reveal-delay': `${Math.min(index, 5) * 60}ms` }"
          @preview="activeCertificate = $event"
        />
      </div>
    </section>

    <LazyCertificatesCertificateModal
      v-if="activeCertificate"
      :certificate="activeCertificate"
      @close="activeCertificate = null"
    />
  </main>
</template>
