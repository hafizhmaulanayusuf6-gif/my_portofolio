# Supabase Storage Setup & Security Architecture

This portfolio separates **publicly published assets** from **private draft uploads** using two dedicated Supabase Storage buckets created by `supabase/migrations/003_portfolio_storage_setup.sql` and extended for SVG technology icons by `supabase/migrations/005_technology_svg_assets.sql`:

| Bucket | Visibility | Purpose |
|---|---|---|
| `portfolio-public` | Public (`public = true`) | Covers, gallery images, certificate previews/PDFs, and SVG technology icons belonging to **published** records (or technologies linked to a published project). |
| `portfolio-private` | Private (`public = false`) | Uploads attached to **draft** records so unpublished files cannot be fetched via a public URL. |

## Allowed MIME Types & Migration 005

Run `supabase/migrations/005_technology_svg_assets.sql` after migrations `001` through `004` to add `image/svg+xml` alongside existing formats without recreating buckets or changing RLS policies:

- `image/webp` (all newly uploaded raster portfolio images: project covers, gallery images, certificate previews)
- `image/svg+xml` (sanitized & SVGO-optimized technology brand icons, restricted by server API to `technologies/` only)
- `application/pdf` (certificate PDF documents)
- `image/jpeg`, `image/png` (retained at bucket level for backwards compatibility with legacy objects)

## Object Key Structure

Both buckets use versioned, unique object keys so CDN and browser caches never serve stale files after replacement (`Cache-Control: 31536000`):

```text
projects/<project-slug>/cover-<timestamp>-<random>.webp
projects/<project-slug>/gallery/<timestamp>-<random>.webp
certificates/<certificate-slug>/image-<timestamp>-<random>.webp
certificates/<certificate-slug>/document-<timestamp>-<random>.pdf
technologies/<tech-slug>/icon-<timestamp>-<random>.svg
```

Database columns store a prefixed reference so the server knows which bucket holds each object:
- `public:technologies/supabase/icon-173...svg` -> served publicly via `/storage/v1/object/public/portfolio-public/...`
- `private:projects/plasvora-app/cover-173...webp` -> never exposed publicly; previewed in `/admin` through short-lived authenticated signed URLs (`/api/admin/storage/signed-url`).
- Legacy local paths starting with `/images/...` remain supported without modification.

## Automatic WebP Normalization Pipeline

1. In `/admin`, administrators can select `JPG`, `JPEG`, `PNG`, or `WEBP` files for project covers, project gallery images, and certificate preview images.
2. Before upload, the browser (`app/utils/imageToWebp.js`) normalizes raster images to WebP via Canvas (preserving PNG transparency, never upscaling):
   - **Project covers & gallery**: max longest side `1920 px`, quality `0.86`.
   - **Certificate preview images**: max longest side `2400 px`, quality `0.91` to keep fine text legible.
3. Both the browser and the Nuxt server upload endpoint (`/api/admin/storage/upload`) verify actual WebP magic bytes (`RIFF....WEBP`) rather than trusting file extensions or client MIME strings.
4. Certificate PDFs remain PDF (up to **10 MB**) and technology icons remain SVG (up to **250 KB**); neither is converted to WebP.

## SVG Icon Import & Sanitization

1. Administrators search the pinned server-side Simple Icons catalog (`GET /api/admin/icons/search?q=...`) or upload a custom `.svg` icon.
2. When importing (`POST /api/admin/icons/import`) or uploading (`POST /api/admin/storage/upload` with `kind=svg`, `folder=technologies`), the server runs strict allowlist SVG sanitization FIRST (`server/utils/svgSanitizer.js`):
   - Rejects `<!DOCTYPE` / `<!ENTITY`, `<script>`, `<foreignObject>`, `<iframe/object/embed>`, `<style>`, `<image>`, `<use>`, `<a>`, animation tags, `on*` event handlers, and external URLs / unsafe URI schemes (`javascript:`, `data:`, `http://`, `https://`, `url(...)`).
   - Reconstructs only validated vector geometry (`<path>`, `<circle>`, `<rect>`, `<polygon>`, `<polyline>`, `<line>`, `<ellipse>`) with safe numeric/color attributes and a validated `viewBox`.
   - Optimizes the sanitized SVG with **SVGO** (`multipass: true`, preserving `viewBox`) and enforces a **250 KB** size limit.
3. The public website renders stored SVGs directly from Supabase Storage via `<img>` (`TechIcon.vue`) with zero public Simple Icons CDN requests and zero client-side catalog bloat.

## Draft-to-Published Promotion Lifecycle

1. Draft uploads go into `portfolio-private` and are previewed in `/admin` via short-lived authenticated signed URLs.
2. Publishing a project, certificate, or technology copies referenced `private:` objects into `portfolio-public`, updates DB references to `public:...`, and removes the private copy only after the copy succeeds.
3. For technologies, an icon is treated as publicly visible when **either** `technologies.is_published = true` **or** the technology is linked to at least one published project via `project_technologies`. Unpublishing or deleting the last published project referencing an unpublished technology demotes its SVG back to `portfolio-private`.
4. Replacement uploads commit the new Storage key and database update first, then delete the superseded object only after confirming no other record references it.

## Validation & Size Limits

- **Raster images (WebP)**: maximum **5 MB** per uploaded file (verified via `RIFF....WEBP` magic bytes).
- **Technology SVG icons**: maximum **250 KB** per file (strict allowlist sanitizer + SVGO, restricted to `technologies/`).
- **Certificate PDFs**: maximum **10 MB** per file (verified via `%PDF-` magic bytes).

## Access Control Policies

Defined in `supabase/migrations/003_portfolio_storage_setup.sql` (unchanged by migration `005`):
- `anon` and non-admin `authenticated` users can only `SELECT` from `portfolio-public`.
- `SELECT` on `portfolio-private` requires `public.is_portfolio_admin()`.
- `INSERT`, `UPDATE`, and `DELETE` on both buckets require `public.is_portfolio_admin()`.
