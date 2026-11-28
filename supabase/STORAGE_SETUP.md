# Supabase Storage Setup & Security Architecture

This portfolio separates **publicly published assets** from **private draft uploads** using two dedicated Supabase Storage buckets created by `supabase/migrations/003_portfolio_storage_setup.sql`:

| Bucket | Visibility | Purpose |
|---|---|---|
| `portfolio-public` | Public (`public = true`) | Covers, gallery images, certificate previews/PDFs, and technology icons belonging to **published** records. |
| `portfolio-private` | Private (`public = false`) | Uploads attached to **draft** records so unpublished files cannot be fetched via a public URL. |

## Object Key Structure

Both buckets follow the same logical path layout:

```text
projects/<project-slug>/cover-<timestamp>-<random>.<ext>
projects/<project-slug>/gallery/<timestamp>-<random>.<ext>
certificates/<certificate-slug>/image-<timestamp>-<random>.<ext>
certificates/<certificate-slug>/document-<timestamp>-<random>.pdf
technologies/<tech-slug>/icon-<timestamp>-<random>.<ext>
```

Database columns store a prefixed reference so the server knows which bucket holds each object:
- `public:projects/plasvora-app/cover-173...webp` -> served publicly via `/storage/v1/object/public/portfolio-public/...`
- `private:projects/plasvora-app/cover-173...webp` -> never exposed publicly; previewed in `/admin` through short-lived authenticated signed URLs (`/api/admin/storage/signed-url`).
- Legacy local paths starting with `/images/...` remain supported without modification.

## Draft-to-Published Promotion Lifecycle

1. When you upload a file while a record is saved as **Draft**, it uploads into `portfolio-private`.
2. In `/admin`, previews are loaded through authenticated signed URLs generated only after verifying the administrator session.
3. When you switch the record to **Published** and save, the server automatically copies referenced `private:` objects into `portfolio-public`, updates the database columns to `public:...`, and removes the old copies from `portfolio-private` only after the database update succeeds.
4. When you unpublish a published record back to **Draft**, the server moves its Storage objects from `portfolio-public` back into `portfolio-private` so draft assets do not remain publicly downloadable.
5. When replacing or deleting a file or record, the server uploads the new file and commits the database update first, then deletes the superseded Storage object to prevent broken references or orphaned files.

## Validation & Limits

- **Images** (`JPEG`, `JPG`, `PNG`, `WEBP`): maximum **5 MB** per file.
- **Documents** (`PDF`): maximum **10 MB** per file.
- Validation runs on both the browser and the Nuxt server upload endpoint (`/api/admin/storage/upload`), inspecting file **magic bytes** (`FF D8 FF`, `89 50 4E 47`, `RIFF....WEBP`, `%PDF-`) in addition to MIME type and bucket-level `allowed_mime_types` / `file_size_limit`.

## Access Control Policies

Defined in `supabase/migrations/003_portfolio_storage_setup.sql`:
- `anon` and non-admin `authenticated` users can only `SELECT` from `portfolio-public`.
- `SELECT` on `portfolio-private` requires `public.is_portfolio_admin()`.
- `INSERT`, `UPDATE`, and `DELETE` on both buckets require `public.is_portfolio_admin()`.
