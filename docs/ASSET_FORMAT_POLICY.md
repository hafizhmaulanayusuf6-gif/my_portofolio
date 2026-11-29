# Asset Format Policy

This document defines the canonical media formats, sizing limits, and storage rules for the FIZZ.dev portfolio.

## Format Matrix

| Asset Category | Accepted Admin Input | Final Stored Format | Max Dimensions / Quality | Max Stored Size | Storage Bucket Path |
|---|---|---|---|---|---|
| Project cover images | JPG, JPEG, PNG, WebP | **WebP** (`image/webp`) | Max `1920 px` longest side, quality `0.86` | `5 MB` | `projects/<slug>/cover-<stamp>-<rand>.webp` |
| Project gallery screenshots | JPG, JPEG, PNG, WebP | **WebP** (`image/webp`) | Max `1920 px` longest side, quality `0.86` | `5 MB` | `projects/<slug>/gallery/<stamp>-<rand>.webp` |
| Certificate preview images | JPG, JPEG, PNG, WebP | **WebP** (`image/webp`) | Max `2400 px` longest side, quality `0.91` | `5 MB` | `certificates/<slug>/image-<stamp>-<rand>.webp` |
| Certificate documents | PDF | **PDF** (`application/pdf`) | Unmodified | `10 MB` | `certificates/<slug>/document-<stamp>-<rand>.pdf` |
| Technology brand icons | Simple Icons catalog or custom `.svg` | **Sanitized SVG** (`image/svg+xml`) | Strict allowlist sanitizer + SVGO | `250 KB` | `technologies/<slug>/icon-<stamp>-<rand>.svg` |

## Strict Rules

1. **No cross-type conversion**: Never convert SVG technology icons or PDF certificates to WebP, and never store newly uploaded raster screenshots as PNG or JPEG.
2. **Magic-byte enforcement**: Both client and server verify `RIFF....WEBP` for raster images and `%PDF-` for documents before storing.
3. **Zero public icon CDN dependency**: Public pages load technology icons from Supabase Storage (or the compact 24-icon legacy fallback in `app/utils/techIcons.js`), never from external Simple Icons CDNs.
4. **Legacy asset compatibility**: Existing local `/images/...` assets (PNG/JPG) remain intact and untouched unless explicitly replaced through the Admin Dashboard.
5. **Immutable versioned keys**: Replacements always write a new timestamped filename and remove the previous object only after the database update succeeds and no other record references it.
