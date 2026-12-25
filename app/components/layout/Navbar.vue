<script setup>
const route = useRoute();
const moreOpen = ref(false);
const moreButton = ref(null);
const activeSection = ref('home');
const isScrolled = ref(false);
let sectionObserver;
let scrollRafId = 0;

const desktopLinks = [
  { label: 'Home', to: '/#home', section: 'home' },
  { label: 'About', to: '/#about', section: 'about' },
  { label: 'Skills', to: '/#skills', section: 'skills' },
  { label: 'Work', to: '/#work', section: 'work' },
  { label: 'Certificates', to: '/#certificates', section: 'certificates' },
  { label: 'Experience', to: '/#experience', section: 'experience' },
  { label: "Let's Talk", to: '/#contact', section: 'contact', cta: true },
];

const mobilePrimaryLinks = [
  { label: 'Home', to: '/#home', section: 'home' },
  { label: 'About', to: '/#about', section: 'about' },
  { label: 'Skills', to: '/#skills', section: 'skills' },
  { label: 'Work', to: '/#work', section: 'work' },
];

const mobileMoreLinks = [
  { label: 'Certificates', to: '/#certificates', section: 'certificates' },
  { label: 'Experience', to: '/#experience', section: 'experience' },
  { label: 'My Process', to: '/#process', section: 'process' },
  { label: 'Contact', to: '/#contact', section: 'contact' },
  { label: 'All Projects', to: '/projects', section: 'projects' },
];

const isMoreActive = computed(() => {
  if (moreOpen.value) return true;
  if (route.path === '/certificates') return true;
  if (route.path !== '/') return false;
  return ['certificates', 'experience', 'process', 'contact'].includes(activeSection.value);
});

function isItemActive(section) {
  if (route.path === '/projects') {
    return section === 'work' || section === 'projects';
  }
  if (route.path === '/certificates') {
    return section === 'certificates';
  }
  return activeSection.value === section;
}

function updateScrollState() {
  const y = window.scrollY;
  // Hysteresis prevents rapid expand/shrink flicker near the scroll boundary
  if (!isScrolled.value && y > 48) {
    isScrolled.value = true;
  } else if (isScrolled.value && y < 24) {
    isScrolled.value = false;
  }

  if (route.path !== '/') return;
  const nearBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 10;
  if (nearBottom) {
    activeSection.value = 'contact';
    return;
  }
  if (y <= 16) {
    activeSection.value = 'home';
  }
}

function scheduleScrollState() {
  if (scrollRafId) return;
  scrollRafId = window.requestAnimationFrame(() => {
    scrollRafId = 0;
    updateScrollState();
  });
}

function observeSections() {
  sectionObserver?.disconnect();
  if (route.path !== '/') {
    activeSection.value = route.path === '/projects'
      ? 'work'
      : route.path === '/certificates'
        ? 'certificates'
        : 'home';
    return;
  }

  nextTick(() => {
    const sections = document.querySelectorAll('#home, #about, #skills, #work, #certificates, #experience, #process, #contact');
    if (!sections.length || !('IntersectionObserver' in window)) return;
    sectionObserver = new IntersectionObserver((entries) => {
      const nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 10;
      if (nearBottom) {
        activeSection.value = 'contact';
        return;
      }
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((first, second) => first.boundingClientRect.top - second.boundingClientRect.top);
      if (visible[0]) activeSection.value = visible[0].target.id;
    }, { rootMargin: '-12% 0px -70% 0px', threshold: 0 });
    sections.forEach((section) => sectionObserver.observe(section));
    updateScrollState();
  });
}

function closeMore() {
  moreOpen.value = false;
}

function onNavClick(section) {
  closeMore();
  if (route.path === '/' && section !== 'projects') {
    activeSection.value = section;
    if (section === 'home') {
      window.scrollTo({ top: 0 });
      return;
    }
    if (route.hash === `#${section}`) {
      document.getElementById(section)?.scrollIntoView();
    }
  }
}

function onKeydown(event) {
  if (event.key === 'Escape' && moreOpen.value) {
    closeMore();
    moreButton.value?.focus();
  }
}

watch(() => route.path, () => {
  closeMore();
  observeSections();
}, { flush: 'post' });

onMounted(() => {
  observeSections();
  updateScrollState();
  window.addEventListener('scroll', scheduleScrollState, { passive: true });
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  sectionObserver?.disconnect();
  window.removeEventListener('scroll', scheduleScrollState);
  if (scrollRafId) {
    window.cancelAnimationFrame(scrollRafId);
    scrollRafId = 0;
  }
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <!-- Desktop floating capsule navigation + mobile static top identity strip -->
  <header class="site-header" :class="{ 'is-scrolled': isScrolled }">
    <div class="nav-shell">
      <NuxtLink class="wordmark" to="/#home" aria-label="Hafizh home" @click="onNavClick('home')">
        F I Z Z<span>.dev</span>
      </NuxtLink>

      <div class="nav-end">
        <span class="mobile-header-meta">Cianjur, ID</span>

        <nav class="primary-nav" aria-label="Main navigation">
          <ul>
            <li v-for="link in desktopLinks" :key="link.section">
              <NuxtLink
                :to="link.to"
                :class="{ 'nav-cta': link.cta }"
                :aria-current="isItemActive(link.section) ? 'location' : undefined"
                @click="onNavClick(link.section)"
              >
                {{ link.label }}
              </NuxtLink>
            </li>
          </ul>
        </nav>

        <LayoutThemeToggle />
      </div>
    </div>
  </header>

  <!-- Mobile More sheet backdrop and compact floating menu -->
  <div
    v-if="moreOpen"
    class="mobile-sheet-backdrop"
    aria-hidden="true"
    @click="closeMore"
  />

  <nav
    id="mobile-more-sheet"
    class="mobile-more-sheet"
    :class="{ 'is-open': moreOpen }"
    aria-label="More navigation"
    :aria-hidden="!moreOpen"
  >
    <p class="mobile-more-title">More sections</p>
    <ul class="mobile-more-list">
      <li v-for="item in mobileMoreLinks" :key="item.section">
        <NuxtLink
          :to="item.to"
          :tabindex="moreOpen ? 0 : -1"
          :aria-current="isItemActive(item.section) ? 'location' : undefined"
          @click="onNavClick(item.section)"
        >
          <svg v-if="item.section === 'experience'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7h16M4 12h11M4 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <svg v-else-if="item.section === 'process'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="6" cy="7" r="2" stroke="currentColor" stroke-width="1.8" />
            <circle cx="12" cy="12" r="2" stroke="currentColor" stroke-width="1.8" />
            <circle cx="18" cy="17" r="2" stroke="currentColor" stroke-width="1.8" />
            <path d="M8 8.5 10.5 10.5M13.5 13.5 16 15.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <svg v-else-if="item.section === 'contact'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" stroke="currentColor" stroke-width="1.8" />
            <path d="m4.5 7 7.5 5.5L19.5 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else-if="item.section === 'certificates'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4.5" width="16" height="11.5" rx="1.5" stroke="currentColor" stroke-width="1.8" />
            <path d="M8 9h8M8 12.2h5M15.5 16v4l-2-1.2-2 1.2v-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.8" />
            <rect x="13.5" y="4" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.8" />
            <rect x="4" y="13.5" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.8" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.8" />
          </svg>
          <span>{{ item.label }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>

  <!-- Mobile floating bottom capsule navigation -->
  <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
    <ul class="mobile-bottom-list">
      <li v-for="link in mobilePrimaryLinks" :key="link.section">
        <NuxtLink
          class="mobile-nav-item"
          :to="link.to"
          :aria-current="isItemActive(link.section) ? 'location' : undefined"
          @click="onNavClick(link.section)"
        >
          <svg v-if="link.section === 'home'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4.5 10.5 12 4.5l7.5 6V19a1 1 0 0 1-1 1h-4.5v-5.5h-4V20H5.5a1 1 0 0 1-1-1v-8.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          </svg>
          <svg v-else-if="link.section === 'about'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="8.2" r="3.5" stroke="currentColor" stroke-width="1.8" />
            <path d="M5 19.2c1.4-3.2 4-4.7 7-4.7s5.6 1.5 7 4.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <svg v-else-if="link.section === 'skills'" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.2 6l-2.4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3.5" y="7" width="17" height="12.5" rx="1.5" stroke="currentColor" stroke-width="1.8" />
            <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" stroke="currentColor" stroke-width="1.8" />
          </svg>
          <span>{{ link.label }}</span>
        </NuxtLink>
      </li>
      <li>
        <button
          ref="moreButton"
          class="mobile-nav-item"
          :class="{ 'is-active': isMoreActive }"
          type="button"
          :aria-expanded="moreOpen"
          aria-controls="mobile-more-sheet"
          :aria-label="moreOpen ? 'Close more navigation' : 'Open more navigation'"
          @click="moreOpen = !moreOpen"
        >
          <svg v-if="!moreOpen" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="6" cy="12" r="1.6" fill="currentColor" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
            <circle cx="18" cy="12" r="1.6" fill="currentColor" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <span>{{ moreOpen ? 'Close' : 'More' }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>
