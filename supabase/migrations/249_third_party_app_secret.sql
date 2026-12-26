-- 249: approved apps must present a client secret
-- Member tp_ keys stay per user. The app secret proves the caller is an approved app.
-- Only the hash is stored. Apply after 248.

ALTER TABLE public.third_party_clients
  ADD COLUMN IF NOT EXISTS secret_hash text;

-- Members do not need to read the client table. The hash must stay server-side.
DROP POLICY IF EXISTS third_party_clients_read_enabled ON public.third_party_clients;
REVOKE SELECT ON TABLE public.third_party_clients FROM authenticated;

UPDATE public.third_party_clients
SET secret_hash = '01bbfcc3d1f921fd939f71dc58866dd658ce7cc944c9587d5f0e376c32b690ca'
WHERE id = 'starorg-codex';
