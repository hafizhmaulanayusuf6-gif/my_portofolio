import { getRequestURL, setResponseHeader } from 'h3';

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event);
  const reqUrl = getRequestURL(event);
  const isLocal = reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1';
  const baseUrl = String(
    isLocal ? (config.public?.siteUrl || 'https://fizzdev.vercel.app') : reqUrl.origin,
  ).replace(/\/+$/, '');

  const routes = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/projects', changefreq: 'weekly', priority: '0.9' },
    { path: '/certificates', changefreq: 'monthly', priority: '0.8' },
  ];

  const items = routes
    .map((route) => [
      '  <url>',
      `    <loc>${escapeXml(`${baseUrl}${route.path}`)}</loc>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      '  </url>',
    ].join('\n'))
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    items,
    '</urlset>',
  ].join('\n');

  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  setResponseHeader(event, 'Cache-Control', 'public, max-age=3600, s-maxage=3600');
  return xml;
});
