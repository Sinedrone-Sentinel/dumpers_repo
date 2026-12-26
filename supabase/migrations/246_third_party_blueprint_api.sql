-- 246: scoped third-party blueprint sync keys
-- StarOrg Codex and later allowlisted apps get their own tp_ key.
-- BP Dumper keeps dr_ keys and log-watcher-webhook.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.third_party_clients (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  min_version text NOT NULL,
  update_url text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.third_party_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES public.third_party_clients(id),
  key_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

CREATE UNIQUE INDEX third_party_api_keys_one_active
  ON public.third_party_api_keys (user_id, client_id)
  WHERE revoked_at IS NULL;

CREATE INDEX third_party_api_keys_user
  ON public.third_party_api_keys (user_id);

ALTER TABLE public.third_party_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.third_party_api_keys ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.third_party_clients FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.third_party_api_keys FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.third_party_clients TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.third_party_clients TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.third_party_api_keys TO service_role;

CREATE POLICY third_party_clients_read_enabled
  ON public.third_party_clients
  FOR SELECT
  TO authenticated
  USING (enabled = true);

INSERT INTO public.third_party_clients (id, display_name, min_version, update_url)
VALUES (
  'starorg-codex',
  'StarOrg Codex',
  '0.0.0',
  'https://github.com/voidput/starorg-strings/releases'
);

CREATE OR REPLACE FUNCTION public.third_party_require_member()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF EXISTS (SELECT 1 FROM public.banned_users WHERE id = v_uid) THEN
    RAISE EXCEPTION 'Account unavailable';
  END IF;
  SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;
  IF v_role IS NULL OR v_role = 'pending' THEN
    RAISE EXCEPTION 'Account pending approval';
  END IF;
  RETURN v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.third_party_require_member() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.issue_third_party_api_key(p_client_id text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid;
  v_key text;
  v_hash text;
BEGIN
  v_uid := public.third_party_require_member();
  IF NOT EXISTS (
    SELECT 1 FROM public.third_party_clients
    WHERE id = p_client_id AND enabled = true
  ) THEN
    RAISE EXCEPTION 'Unknown client';
  END IF;

  UPDATE public.third_party_api_keys
  SET revoked_at = now()
  WHERE user_id = v_uid
    AND client_id = p_client_id
    AND revoked_at IS NULL;

  v_key := 'tp_' || encode(gen_random_bytes(24), 'hex');
  v_hash := encode(digest(v_key, 'sha256'), 'hex');

  INSERT INTO public.third_party_api_keys (user_id, client_id, key_hash)
  VALUES (v_uid, p_client_id, v_hash);

  RETURN v_key;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_third_party_api_key(p_client_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  v_uid := public.third_party_require_member();
  UPDATE public.third_party_api_keys
  SET revoked_at = now()
  WHERE user_id = v_uid
    AND client_id = p_client_id
    AND revoked_at IS NULL;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_third_party_api_key_status(p_client_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_row public.third_party_api_keys%ROWTYPE;
BEGIN
  v_uid := public.third_party_require_member();
  SELECT * INTO v_row
  FROM public.third_party_api_keys
  WHERE user_id = v_uid
    AND client_id = p_client_id
    AND revoked_at IS NULL
  LIMIT 1;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('active', false);
  END IF;

  RETURN jsonb_build_object(
    'active', true,
    'createdAt', v_row.created_at,
    'lastUsedAt', v_row.last_used_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_third_party_api_key(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_third_party_api_key(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_third_party_api_key_status(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_third_party_api_key(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_third_party_api_key(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_third_party_api_key_status(text) TO authenticated;
