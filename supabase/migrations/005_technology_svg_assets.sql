-- Additive migration 005: Permit SVG technology icons in existing portfolio Storage buckets
-- Safe & idempotent: updates only allowed_mime_types on portfolio-public and portfolio-private.
-- Preserves existing bucket IDs, public/private visibility, 10 MB file_size_limit,
-- legacy JPEG/PNG/WebP/PDF support, and all existing storage.objects RLS policies.
-- Do not drop or recreate buckets.

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'application/pdf'
]
where id in ('portfolio-public', 'portfolio-private');
