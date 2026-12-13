-- "How did you hear about us?" collected at signup and shown as a chart in admin settings.
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "acquisition_source" TEXT;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "acquisition_source_detail" TEXT;
