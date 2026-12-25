<script setup>
import { portfolioData } from '~/data/portfolio.js';

const { data, pending, error } = await usePortfolioData();
const runtimeConfig = useRuntimeConfig();
useScrollReveal();
const content = computed(() => data.value || portfolioData);
const activeCertificate = ref(null);
const activeProject = ref(null);
const emailCopied = ref(false);
let copyResetTimer = null;

async function copyEmailAddress() {
  const email = content.value.profile?.email;
  if (!email || typeof window === 'undefined') return;
  let copied = false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) {
    try {
      const helper = document.createElement('textarea');
      helper.value = email;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      copied = document.execCommand('copy');
      document.body.removeChild(helper);
    } catch {
      copied = false;
    }
  }
  if (copied) {
    emailCopied.value = true;
    clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      emailCopied.value = false;
    }, 2400);
  }
}

onBeforeUnmount(() => {
  clearTimeout(copyResetTimer);
});

const featuredProjects = computed(() => {
  const published = (content.value.projects || [])
    .filter((project) => project.published !== false)
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const featured = published.filter((project) => project.featured);
  return featured.length ? featured : published;
});

const featuredCertificates = computed(() => {
  const published = (content.value.certificates || [])
    .filter((certificate) => certificate.published !== false)
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const featured = published.filter((certificate) => certificate.featured);
  return (featured.length ? featured : published).slice(0, 3);
});

const skillGroupMap = {
  html5: 'Frontend & UI',
  css3: 'Frontend & UI',
  javascript: 'Frontend & UI',
  bootstrap: 'Frontend & UI',
  figma: 'Frontend & UI',
  php: 'Backend & Data',
  laravel: 'Backend & Data',
  nodedotjs: 'Backend & Data',
  mysql: 'Backend & Data',
  web3dotjs: 'Backend & Data',
  dart: 'Mobile & Workflow',
  flutter: 'Mobile & Workflow',
  git: 'Mobile & Workflow',
  github: 'Mobile & Workflow',
};

const groupedTechnologies = computed(() => {
  const sourceList = Array.isArray(content.value.technologies)
    ? content.value.technologies
    : (content.value.skills || []);

  const defaultOrder = ['Frontend & UI', 'Backend & Data', 'Mobile & Workflow', 'Other tools'];
  const buckets = new Map();

  for (const label of defaultOrder) {
    buckets.set(label, []);
  }

  for (const item of sourceList) {
    const group = item.category || skillGroupMap[item.icon] || 'Other tools';
    if (!buckets.has(group)) buckets.set(group, []);
    buckets.get(group).push(item);
  }

  return Array.from(buckets.entries())
    .map(([label, items]) => ({ label, items }))
    .filter((group) => group.items.length > 0);
});

// Broader competency skills appear alongside the technology groups when loaded from Supabase
const competencySkills = computed(() => {
  if (!Array.isArray(content.value.technologies)) return [];
  return (content.value.skills || []).filter((item) => Boolean(item?.name));
});

const siteUrl = String(runtimeConfig.public?.siteUrl || 'https://fizzdev.vercel.app').replace(/\/+$/, '');
const ogImageUrl = `${siteUrl}/og-image.png`;

useSeoMeta({
  title: 'Hafizh Maulana Yusuf | Developer Portfolio',
  description: 'Explore the projects, skills, and learning journey of Hafizh Maulana Yusuf, a software development student.',
  ogTitle: 'Hafizh Maulana Yusuf | Developer Portfolio',
  ogDescription: 'A personal portfolio of web projects and software development learning.',
  ogType: 'website',
  ogUrl: `${siteUrl}/`,
  ogImage: ogImageUrl,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  twitterTitle: 'Hafizh Maulana Yusuf | Developer Portfolio',
  twitterDescription: 'A personal portfolio of web projects and software development learning.',
  twitterImage: ogImageUrl,
});
</script>

<template>
  <main id="main-content" class="page-main">
    <p v-if="error" class="container status-message" role="alert">
      Online portfolio data could not be loaded. Showing the saved project and skill details instead.
    </p>

    <section id="home" class="hero container" aria-labelledby="hero-title">
      <div class="hero-grid">
        <div class="hero-copy">
          <p class="hero-greeting">Hello, I'm</p>
          <h1 id="hero-title">{{ content.profile.name }}</h1>
          <p class="hero-role">{{ content.profile.role }}</p>
          <p class="hero-description">{{ content.profile.introduction }}</p>
          <div class="hero-actions">
            <NuxtLink class="button" to="/#work">View my work</NuxtLink>
            <NuxtLink class="button button-secondary" to="/#contact">Contact me</NuxtLink>
          </div>
        </div>

        <figure class="hero-portrait-wrap">
          <div class="hero-portrait-stage">
            <div class="hero-portrait-frame">
              <img
                class="hero-portrait"
                :src="content.profile.portrait"
                :alt="content.profile.portraitAlt"
                width="720"
                height="1280"
                fetchpriority="high"
                decoding="async"
              >
            </div>
          </div>
          <figcaption class="portrait-caption">
            <span>{{ content.profile.location }}</span>
            <span>Software development student</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <section id="about" class="section section-soft" aria-labelledby="about-title">
      <div class="container about-grid">
        <div class="about-photo-stage" data-reveal="from-left">
          <figure class="about-photo-frame">
            <img
              class="about-photo"
              :src="content.profile.aboutImage"
              :alt="content.profile.aboutImageAlt"
              width="780"
              height="1040"
              loading="lazy"
              decoding="async"
            >
          </figure>
        </div>
        <div class="about-copy" data-reveal style="--reveal-delay: 135ms;">
          <div class="section-heading about-heading">
            <p class="section-kicker">A little about me</p>
            <h2 id="about-title">About me</h2>
          </div>
          <h3>I learn by building.</h3>
          <p class="about-lead">{{ content.profile.about }}</p>
          <div class="about-note">
            <p class="about-note-label">What I'm learning now</p>
            <p>{{ content.profile.currentFocus }}</p>
          </div>
        </div>
      </div>
    </section>

    <section id="skills" class="section" aria-labelledby="skills-title">
      <div class="container">
        <div class="skills-layout">
          <div class="skills-intro" data-reveal>
            <div class="section-heading">
              <p class="section-kicker">Tools I use</p>
              <h2 id="skills-title">Skills and technologies</h2>
            </div>
            <p>A working list of technologies explored through study and project work. No proficiency scores, just the tools behind the work.</p>
          </div>
          <div class="skills-groups">
            <div v-if="pending" class="skeleton-skills" role="status" aria-busy="true" aria-label="Loading skills and technologies">
              <div v-for="n in 8" :key="n" class="skeleton-block skeleton-pill" />
            </div>
            <div v-else-if="!groupedTechnologies.length && !competencySkills.length" class="empty-state">
              <h3>No skills have been added yet.</h3>
              <p>Add verified technologies to the portfolio data to show them here.</p>
            </div>
            <div v-else class="skill-group-stack">
              <div
                v-for="(group, groupIndex) in groupedTechnologies"
                :key="group.label"
                class="skill-group"
                data-reveal
                :style="{ '--reveal-delay': `${groupIndex * 65}ms` }"
              >
                <h3 class="skill-group-title">{{ group.label }}</h3>
                <ul class="skills-list" :aria-label="`${group.label} skills`">
                  <li v-for="tech in group.items" :key="tech.id || tech.name">
                    <NuxtLink
                      class="skill-item"
                      :to="{ path: '/projects', query: { tech: tech.name } }"
                      :aria-label="`Filter projects built with ${tech.name}`"
                    >
                      <TechIcon
                        :name="tech.icon || ''"
                        :label="tech.name"
                        :icon-url="tech.iconUrl || ''"
                        :color="tech.color || ''"
                      />
                      <span>{{ tech.name }}</span>
                    </NuxtLink>
                  </li>
                </ul>
              </div>

              <div
                v-if="competencySkills.length"
                class="skill-group skill-competencies"
                data-reveal
                :style="{ '--reveal-delay': `${groupedTechnologies.length * 65}ms` }"
              >
                <h3 class="skill-group-title">Core competencies</h3>
                <ul class="competency-list" aria-label="Core engineering competencies">
                  <li v-for="item in competencySkills" :key="item.id || item.name" class="competency-item">
                    <div class="competency-head">
                      <span class="competency-name">{{ item.name }}</span>
                      <span class="competency-category">{{ item.category }}</span>
                    </div>
                    <p v-if="item.description" class="competency-desc">{{ item.description }}</p>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="work" class="section section-soft" aria-labelledby="work-title">
      <div class="container">
        <div class="selected-work-head" data-reveal>
          <div class="section-heading">
            <p class="section-kicker">Selected work</p>
            <h2 id="work-title">Projects I've built</h2>
            <p>A few projects from coursework and independent practice.</p>
          </div>
          <NuxtLink class="text-link" to="/projects">View all projects</NuxtLink>
        </div>

        <div v-if="pending" class="project-grid project-grid-featured" role="status" aria-busy="true" aria-label="Loading featured projects">
          <div v-for="n in 2" :key="n" class="skeleton-card">
            <div class="skeleton-block skeleton-media-project" />
            <div class="skeleton-card-body">
              <div class="skeleton-block skeleton-line-sm" />
              <div class="skeleton-block skeleton-line-lg" />
              <div class="skeleton-block skeleton-line-md" />
            </div>
          </div>
        </div>
        <div v-else-if="!featuredProjects.length" class="empty-state">
          <h3>No featured projects yet.</h3>
          <p>Publish a verified project to add it to this section.</p>
        </div>
        <div v-else>
          <LazyProjectsProjectCarousel hydrate-on-visible :projects="featuredProjects" @select="activeProject = $event" />
        </div>
      </div>
    </section>

    <section id="certificates" class="section" aria-labelledby="certificates-home-title">
      <div class="container">
        <div class="selected-work-head" data-reveal>
          <div class="section-heading">
            <p class="section-kicker certificates-eyebrow">CERTIFICATIONS</p>
            <h2 id="certificates-home-title">Certificates &amp; Learning</h2>
            <p>A collection of certificates and learning milestones from my software development journey.</p>
          </div>
          <NuxtLink class="text-link" to="/certificates">View all certificates</NuxtLink>
        </div>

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
        <div v-else-if="!featuredCertificates.length" class="certificates-empty" data-reveal role="status">
          <div class="certificates-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="4" y="4.5" width="16" height="11.5" rx="1.5" stroke="currentColor" stroke-width="1.7" />
              <path d="M8 9h8M8 12.2h5M15.5 16v4l-2-1.2-2 1.2v-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
          <div class="certificates-empty-copy">
            <h3>Certificates will be added soon.</h3>
            <p>Verified course completions and technical credentials will appear here once uploaded.</p>
          </div>
        </div>
        <div v-else class="certificates-grid">
          <CertificatesCertificateCard
            v-for="(certificate, index) in featuredCertificates"
            :key="certificate.id"
            :certificate="certificate"
            data-reveal
            :style="{ '--reveal-delay': `${index * 65}ms` }"
            @preview="activeCertificate = $event"
          />
        </div>
      </div>
    </section>

    <section id="experience" class="section section-soft" aria-labelledby="experience-title">
      <div class="container experience-layout">
        <div class="section-heading experience-intro" data-reveal>
          <p class="section-kicker">Learning through practice</p>
          <h2 id="experience-title">Experience</h2>
          <p>My current path is shaped by study, coursework, and building projects.</p>
        </div>
        <div v-if="!content.experience?.length" class="empty-state">
          <h3>No experience entries yet.</h3>
          <p>Published learning and work experiences will appear here.</p>
        </div>
        <LazySectionsExperienceTimeline v-else hydrate-on-visible :items="content.experience" />
      </div>
    </section>

    <section id="process" class="section" aria-labelledby="process-title">
      <div class="container">
        <div class="section-heading" data-reveal>
          <p class="section-kicker">How I approach a project</p>
          <h2 id="process-title">My process</h2>
          <p>A practical sequence from understanding the problem to improving the result.</p>
        </div>
        <ol class="process-list">
          <li
            v-for="(step, index) in content.process"
            :key="step.name"
            class="process-item"
            data-reveal
            :style="{ '--reveal-delay': `${index * 55}ms` }"
          >
            <span class="process-number">{{ String(index + 1).padStart(2, '0') }}</span>
            <h3>{{ step.name }}</h3>
            <p>{{ step.description }}</p>
          </li>
        </ol>
      </div>
    </section>

    <section id="contact" class="contact-section" aria-labelledby="contact-title">
      <div class="container contact-stack" data-reveal>
        <div class="contact-grid">
          <div class="contact-copy">
            <p class="section-kicker">Contact</p>
            <h2 id="contact-title">Have a project in mind?</h2>
            <p>I'm open to meeting people, exchanging ideas, and learning through collaborative work.</p>
          </div>
          <div class="contact-actions">
            <a class="contact-action" :href="`mailto:${content.profile.email}`">Email Hafizh</a>
            <div class="contact-email-row">
              <a class="contact-email-link" :href="`mailto:${content.profile.email}`">{{ content.profile.email }}</a>
              <button
                class="contact-copy-btn"
                type="button"
                :aria-label="emailCopied ? 'Email address copied' : 'Copy email address'"
                @click="copyEmailAddress"
              >
                <svg v-if="!emailCopied" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="9" y="9" width="11" height="11" rx="1.5" stroke="currentColor" stroke-width="1.8" />
                  <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ emailCopied ? 'Copied' : 'Copy' }}</span>
              </button>
            </div>
            <span class="visually-hidden" role="status" aria-live="polite">
              {{ emailCopied ? `Copied ${content.profile.email} to clipboard` : '' }}
            </span>
          </div>
        </div>

        <div class="contact-channels" aria-label="Direct social contact methods">
          <a
            class="contact-channel"
            data-social-link="linkedin"
            :href="content.profile.socialContacts.linkedin.href"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="content.profile.socialContacts.linkedin.actionLabel"
          >
            <span class="contact-channel-icon">
              <SocialIcon name="linkedin" />
            </span>
            <span class="contact-channel-body">
              <span class="contact-channel-title">{{ content.profile.socialContacts.linkedin.name }}</span>
              <span class="contact-channel-sub">{{ content.profile.socialContacts.linkedin.supportingText }}</span>
            </span>
          </a>

          <a
            class="contact-channel"
            data-social-link="whatsapp"
            :href="content.profile.socialContacts.whatsapp.href"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`${content.profile.socialContacts.whatsapp.actionLabel} (${content.profile.socialContacts.whatsapp.phone})`"
          >
            <span class="contact-channel-icon">
              <SocialIcon name="whatsapp" />
            </span>
            <span class="contact-channel-body">
              <span class="contact-channel-title">
                {{ content.profile.socialContacts.whatsapp.name }}
                <span class="contact-channel-phone">{{ content.profile.socialContacts.whatsapp.phone }}</span>
              </span>
              <span class="contact-channel-sub">{{ content.profile.socialContacts.whatsapp.supportingText }}</span>
            </span>
          </a>
        </div>
      </div>
    </section>

    <LazyProjectsProjectModal
      v-if="activeProject"
      :project="activeProject"
      @close="activeProject = null"
    />

    <LazyCertificatesCertificateModal
      v-if="activeCertificate"
      :certificate="activeCertificate"
      @close="activeCertificate = null"
    />
  </main>
</template>
