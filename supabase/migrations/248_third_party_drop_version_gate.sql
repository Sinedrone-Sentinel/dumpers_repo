-- 248: third-party blueprint sync does not gate another app's version
-- StarOrg Codex is not BP Dumper. Drop the unused min version and update URL.
-- Apply after 247.

ALTER TABLE public.third_party_clients
  DROP COLUMN IF EXISTS min_version,
  DROP COLUMN IF EXISTS update_url;
