-- 250: approved apps are an allowlist, not a baked-in secret
-- A public desktop download cannot keep X-Client-Secret. Sync now needs
-- an enabled client id plus the member tp_ key. Apply after 249.

ALTER TABLE public.third_party_clients
  DROP COLUMN IF EXISTS secret_hash;
