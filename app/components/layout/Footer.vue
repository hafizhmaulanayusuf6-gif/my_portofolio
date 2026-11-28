<script setup>
import { portfolioData } from '~/data/portfolio.js';

const currentYear = new Date().getFullYear();
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-row">
      <div class="footer-brand">
        <NuxtLink class="wordmark footer-wordmark" to="/#home" aria-label="Hafizh home">hafizh<span>.</span></NuxtLink>
        <p class="footer-copy">© {{ currentYear }} {{ portfolioData.profile.name }}</p>
      </div>
      <nav class="footer-socials" aria-label="Footer links">
        <a
          v-for="link in portfolioData.profile.links"
          :key="link.label"
          :href="link.href"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ link.label }}
        </a>
        <NuxtLink to="/projects">All projects</NuxtLink>
        <NuxtLink to="/certificates">Certificates</NuxtLink>
      </nav>
    </div>
  </footer>
</template>
