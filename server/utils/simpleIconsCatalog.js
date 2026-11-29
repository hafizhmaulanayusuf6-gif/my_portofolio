import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createError } from 'h3';
import { MAX_SVG_BYTES } from './svgSanitizer.js';

export const SIMPLE_ICONS_VERSION = '16.37.0';
const PINNED_CDN_ORIGIN = 'https://cdn.jsdelivr.net';
const SLUG_RE = /^[a-z0-9_]+$/;

let catalogPromise = null;

function compactTerm(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function readRawCompactIndex() {
  // Primary in Nitro runtime (node-server & Vercel): bundled static server asset (never parsed by esbuild)
  if (typeof useStorage === 'function') {
    try {
      const stored = await useStorage('assets:server').getItem('simple-icons-index.json');
      if (stored) {
        return typeof stored === 'string' ? JSON.parse(stored) : stored;
      }
    } catch {
      // Fall back to direct file read below (e.g. standalone Node scripts/tests)
    }
  }

  const diskPath = path.resolve(process.cwd(), 'server/assets/simple-icons-index.json');
  const raw = await readFile(diskPath, 'utf8');
  return JSON.parse(raw);
}

async function getCatalogState() {
  if (!catalogPromise) {
    catalogPromise = readRawCompactIndex().then((payload) => {
      const tuples = Array.isArray(payload?.items) ? payload.items : [];
      const items = tuples.map((tuple) => {
        const title = String(tuple[0] || '');
        const slug = String(tuple[1] || '').toLowerCase();
        const hex = String(tuple[2] || '').toUpperCase();
        const aliases = Array.isArray(tuple[3]) ? tuple[3].map((a) => String(a).toLowerCase()) : [];
        const titleLower = title.toLowerCase();
        return {
          title,
          slug,
          hex,
          titleLower,
          compactTitle: compactTerm(titleLower),
          aliases,
          compactAliases: aliases.map(compactTerm),
        };
      });
      return {
        version: payload?.version || SIMPLE_ICONS_VERSION,
        items,
        slugMap: new Map(items.map((item) => [item.slug, item])),
      };
    });
  }
  return catalogPromise;
}

export async function getSimpleIconsCount() {
  const state = await getCatalogState();
  return state.items.length;
}

export async function findSimpleIconBySlug(rawSlug) {
  const slug = String(rawSlug || '').trim().toLowerCase();
  if (!slug || !SLUG_RE.test(slug)) return null;
  const state = await getCatalogState();
  const found = state.slugMap.get(slug);
  if (!found) return null;
  return {
    title: found.title,
    slug: found.slug,
    hex: found.hex,
  };
}

export async function searchSimpleIcons(rawQuery, maxResults = 20) {
  const query = String(rawQuery || '').trim().toLowerCase();
  if (query.length < 2) return [];

  const { items } = await getCatalogState();
  const compactQuery = compactTerm(query);
  const limit = Math.min(Math.max(1, Number(maxResults) || 20), 20);
  const scored = [];

  for (const item of items) {
    let score = 0;

    if (item.slug === query || item.titleLower === query || (compactQuery && item.compactTitle === compactQuery)) {
      score = 100;
    } else if (item.slug.startsWith(query) || item.titleLower.startsWith(query)) {
      score = 85;
    } else if (compactQuery && (item.slug.startsWith(compactQuery) || item.compactTitle.startsWith(compactQuery))) {
      score = 78;
    } else if (item.aliases.some((alias) => alias === query || alias.startsWith(query))) {
      score = 72;
    } else if (item.titleLower.includes(query) || item.slug.includes(query)) {
      score = 55;
    } else if (compactQuery && (item.compactTitle.includes(compactQuery) || item.compactAliases.some((a) => a.includes(compactQuery)))) {
      score = 45;
    } else if (item.aliases.some((alias) => alias.includes(query))) {
      score = 40;
    }

    if (score > 0) {
      scored.push({ score, item });
    }
  }

  scored.sort((a, b) => (
    b.score - a.score
    || a.item.title.length - b.item.title.length
    || a.item.title.localeCompare(b.item.title)
  ));

  return scored.slice(0, limit).map(({ item }) => ({
    title: item.title,
    slug: item.slug,
    hex: item.hex,
  }));
}

let cachedIconsDir = null;
function resolveLocalIconsDir() {
  if (cachedIconsDir !== null) return cachedIconsDir;
  try {
    const req = createRequire(import.meta.url);
    const iconsJsonPath = req.resolve('simple-icons/icons.json');
    cachedIconsDir = path.resolve(path.dirname(iconsJsonPath), '..', 'icons');
    return cachedIconsDir;
  } catch {
    cachedIconsDir = path.join(process.cwd(), 'node_modules', 'simple-icons', 'icons');
    return cachedIconsDir;
  }
}

export async function loadSimpleIconSvg(rawSlug) {
  const entry = await findSimpleIconBySlug(rawSlug);
  if (!entry) {
    throw createError({
      statusCode: 404,
      statusMessage: `Icon "${String(rawSlug || '').slice(0, 64)}" was not found in the Simple Icons catalog.`,
    });
  }

  // Primary source: locally installed pinned simple-icons package (zero network latency)
  const localDir = resolveLocalIconsDir();
  if (localDir) {
    try {
      const localSvg = await readFile(path.join(localDir, `${entry.slug}.svg`), 'utf8');
      if (localSvg && localSvg.trim().startsWith('<svg')) {
        return { entry, rawSvg: localSvg, source: 'local-package' };
      }
    } catch {
      // Fall through to pinned CDN only if local icon files were pruned by serverless bundling
    }
  }

  // Strictly pinned fallback: official jsDelivr host + exact pinned package version only
  const pinnedUrl = `${PINNED_CDN_ORIGIN}/npm/simple-icons@${SIMPLE_ICONS_VERSION}/icons/${entry.slug}.svg`;
  try {
    const response = await fetch(pinnedUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'image/svg+xml' },
    });

    if (!response.ok) {
      throw createError({
        statusCode: 502,
        statusMessage: `Could not retrieve the "${entry.title}" SVG from Simple Icons (HTTP ${response.status}).`,
      });
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_SVG_BYTES) {
      throw createError({ statusCode: 413, statusMessage: 'Retrieved SVG exceeds the 250 KB size limit.' });
    }

    const rawSvg = await response.text();
    if (Buffer.byteLength(rawSvg, 'utf8') > MAX_SVG_BYTES) {
      throw createError({ statusCode: 413, statusMessage: 'Retrieved SVG exceeds the 250 KB size limit.' });
    }

    return { entry, rawSvg, source: 'pinned-cdn' };
  } catch (err) {
    if (err?.statusCode) throw err;
    throw createError({
      statusCode: 502,
      statusMessage: `Simple Icons source is temporarily unavailable for "${entry.title}". You can upload a custom SVG instead.`,
    });
  }
}
