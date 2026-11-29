import { createError } from 'h3';
import { optimize } from 'svgo';

export const MAX_SVG_BYTES = 250 * 1024;

const FORBIDDEN_TAG_RE = /<\s*(script|foreignobject|iframe|object|embed|style|link|image|feimage|animate\w*|set|audio|video|use|a|handler|meta|base|form|input|button|textarea|select|applet|frame|frameset)\b/i;
const FORBIDDEN_ATTR_RE = /\b(on[a-z0-9_-]+|xlink:href|href|src|action|formaction)\s*=/i;
const FORBIDDEN_SCHEME_RE = /\b(javascript|vbscript|data)\s*:|expression\s*\(|@import\b/i;
const EXTERNAL_URL_RE = /url\s*\(\s*['"]?\s*(?:https?:|\/\/|data:)/i;

const ALLOWED_SHAPE_TAGS = new Set([
  'path',
  'circle',
  'rect',
  'polygon',
  'polyline',
  'line',
  'ellipse',
]);

const ALLOWED_ATTRS_BY_TAG = {
  path: new Set(['d', 'fill', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'transform']),
  circle: new Set(['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width', 'opacity', 'transform']),
  rect: new Set(['x', 'y', 'width', 'height', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'opacity', 'transform']),
  polygon: new Set(['points', 'fill', 'fill-rule', 'stroke', 'stroke-width', 'opacity', 'transform']),
  polyline: new Set(['points', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'transform']),
  line: new Set(['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width', 'stroke-linecap', 'opacity', 'transform']),
  ellipse: new Set(['cx', 'cy', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'opacity', 'transform']),
};

const SAFE_PATH_RE = /^[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\-\s]+$/;
const SAFE_NUMBER_RE = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const SAFE_POINTS_RE = /^[-0-9.,+\s]+$/;
const SAFE_COLOR_RE = /^(none|currentcolor|#[0-9a-f]{3}|#[0-9a-f]{6})$/i;
const SAFE_RULE_RE = /^(nonzero|evenodd)$/i;
const SAFE_CAP_RE = /^(butt|round|square)$/i;
const SAFE_JOIN_RE = /^(miter|round|bevel)$/i;
const SAFE_TRANSFORM_RE = /^(?:(?:translate|scale|rotate|skewX|skewY|matrix)\(\s*[-0-9.,+\s]+\s*\)\s*)+$/i;
const SAFE_VIEWBOX_RE = /^-?(?:\d+\.?\d*|\.\d+)[\s,]+-?(?:\d+\.?\d*|\.\d+)[\s,]+(?:\d+\.?\d*|\.\d+)[\s,]+(?:\d+\.?\d*|\.\d+)$/;

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseAttributes(attrSource) {
  const attrs = new Map();
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = attrRe.exec(attrSource)) !== null) {
    const key = match[1].toLowerCase();
    const val = (match[2] ?? match[3] ?? '').trim();
    attrs.set(key, val);
  }
  return attrs;
}

function validateAttributeValue(name, value) {
  if (!value || value.length > 100000) return null;
  if (FORBIDDEN_SCHEME_RE.test(value) || EXTERNAL_URL_RE.test(value)) return null;

  switch (name) {
    case 'd':
      return SAFE_PATH_RE.test(value) ? value : null;
    case 'points':
      return SAFE_POINTS_RE.test(value) ? value : null;
    case 'cx':
    case 'cy':
    case 'r':
    case 'rx':
    case 'ry':
    case 'x':
    case 'y':
    case 'x1':
    case 'y1':
    case 'x2':
    case 'y2':
    case 'width':
    case 'height':
    case 'stroke-width':
    case 'opacity':
    case 'fill-opacity':
    case 'stroke-opacity':
      return SAFE_NUMBER_RE.test(value) ? value : null;
    case 'fill':
    case 'stroke':
      return SAFE_COLOR_RE.test(value) ? value : null;
    case 'fill-rule':
    case 'clip-rule':
      return SAFE_RULE_RE.test(value) ? value : null;
    case 'stroke-linecap':
      return SAFE_CAP_RE.test(value) ? value : null;
    case 'stroke-linejoin':
      return SAFE_JOIN_RE.test(value) ? value : null;
    case 'transform':
      return SAFE_TRANSFORM_RE.test(value) ? value : null;
    default:
      return null;
  }
}

export function sanitizeAndOptimizeSvg(input, options = {}) {
  const rawBuffer = Buffer.isBuffer(input) ? input : Buffer.from(String(input ?? ''), 'utf8');

  if (rawBuffer.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'SVG file is empty.' });
  }
  if (rawBuffer.length > MAX_SVG_BYTES) {
    throw createError({ statusCode: 400, statusMessage: 'SVG file exceeds the 250 KB size limit.' });
  }
  if (rawBuffer.includes(0x00)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid binary content in SVG file.' });
  }

  let source = rawBuffer.toString('utf8').replace(/^\uFEFF/, '').trim();

  // Reject DTD / XML entity declarations upfront to block XXE-style payloads
  if (/<!\s*(doctype|entity)\b/i.test(source)) {
    throw createError({ statusCode: 400, statusMessage: 'SVG files with DOCTYPE or ENTITY declarations are not allowed.' });
  }

  // Strip XML prolog, comments, and harmless <title>/<desc>/<metadata> blocks before inspection
  source = source
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*(title|desc|metadata)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .trim();

  if (FORBIDDEN_TAG_RE.test(source)) {
    throw createError({ statusCode: 400, statusMessage: 'SVG contains disallowed executable or external elements.' });
  }
  if (FORBIDDEN_ATTR_RE.test(source)) {
    throw createError({ statusCode: 400, statusMessage: 'SVG contains disallowed event handler or external reference attributes.' });
  }
  if (FORBIDDEN_SCHEME_RE.test(source) || EXTERNAL_URL_RE.test(source)) {
    throw createError({ statusCode: 400, statusMessage: 'SVG contains unsafe URI schemes or external resource references.' });
  }

  const rootMatch = source.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/i);
  if (!rootMatch) {
    throw createError({ statusCode: 400, statusMessage: 'Uploaded file must be a valid root <svg> document.' });
  }

  const rootAttrs = parseAttributes(rootMatch[1]);
  const innerMarkup = rootMatch[2];

  // Validate root viewBox (fallback to width/height when both are positive numbers)
  let viewBox = rootAttrs.get('viewbox') || '';
  if (!viewBox) {
    const w = Number.parseFloat(rootAttrs.get('width') || '');
    const h = Number.parseFloat(rootAttrs.get('height') || '');
    if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
      viewBox = `0 0 ${w} ${h}`;
    } else {
      viewBox = '0 0 24 24';
    }
  }
  if (!SAFE_VIEWBOX_RE.test(viewBox)) {
    throw createError({ statusCode: 400, statusMessage: 'SVG has an invalid viewBox attribute.' });
  }

  // Extract only strictly allowlisted vector primitives; reject unknown tags
  const cleanElements = [];
  const tagTokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:_-]*)([^>]*?)(\/?)>/g;
  let token;
  while ((token = tagTokenRe.exec(innerMarkup)) !== null) {
    const isClosing = token[1] === '/';
    const tagName = token[2].toLowerCase();
    const attrStr = token[3] || '';

    if (tagName === 'g' || tagName === 'defs') {
      // Allow grouping wrappers only without unsafe attributes; children are validated individually
      if (!isClosing && attrStr.trim()) {
        const gAttrs = parseAttributes(attrStr);
        for (const [key] of gAttrs.entries()) {
          if (!['fill', 'stroke', 'opacity', 'transform', 'id', 'class'].includes(key)) {
            throw createError({ statusCode: 400, statusMessage: `SVG contains unsupported attribute "${key}" on <${tagName}>.` });
          }
        }
      }
      continue;
    }

    if (!ALLOWED_SHAPE_TAGS.has(tagName)) {
      throw createError({ statusCode: 400, statusMessage: `SVG contains unsupported element <${tagName}>.` });
    }
    if (isClosing) continue;

    const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tagName];
    const parsedAttrs = parseAttributes(attrStr);
    const serializedAttrs = [];

    for (const [key, val] of parsedAttrs.entries()) {
      if (!allowedAttrs.has(key)) continue;
      const safeVal = validateAttributeValue(key, val);
      if (safeVal === null) {
        throw createError({ statusCode: 400, statusMessage: `SVG attribute "${key}" on <${tagName}> has an invalid value.` });
      }
      serializedAttrs.push(`${key}="${escapeAttr(safeVal)}"`);
    }

    if (tagName === 'path' && !parsedAttrs.has('d')) {
      continue;
    }

    cleanElements.push(`<${tagName}${serializedAttrs.length ? ` ${serializedAttrs.join(' ')}` : ''}/>`);
  }

  if (cleanElements.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'SVG does not contain any valid vector shapes.' });
  }

  const rootFill = options.fillColor && /^#[0-9a-fA-F]{6}$/.test(options.fillColor)
    ? options.fillColor.toUpperCase()
    : (rootAttrs.get('fill') && SAFE_COLOR_RE.test(rootAttrs.get('fill')) ? rootAttrs.get('fill') : null);

  const fillAttr = rootFill ? ` fill="${escapeAttr(rootFill)}"` : '';
  const sanitizedMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${escapeAttr(viewBox)}"${fillAttr}>${cleanElements.join('')}</svg>`;

  // Run SVGO ONLY after strict allowlist sanitization (SVGO v4 preset-default preserves viewBox)
  const optimized = optimize(sanitizedMarkup, {
    multipass: true,
    plugins: [
      'preset-default',
      'removeDimensions',
    ],
  });

  const finalSvg = String(optimized?.data || sanitizedMarkup).trim();
  const finalBuffer = Buffer.from(finalSvg, 'utf8');

  if (!finalSvg.startsWith('<svg') || !finalSvg.endsWith('</svg>') || finalBuffer.length > MAX_SVG_BYTES) {
    throw createError({ statusCode: 400, statusMessage: 'Could not produce a safe optimized SVG.' });
  }

  return {
    svg: finalSvg,
    buffer: finalBuffer,
    bytes: finalBuffer.length,
    viewBox,
  };
}
