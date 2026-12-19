-- 230: Restore bio-code RSI verification and remove Citizen iD / Spectrum.
-- Never un-verify a currently verified member. Never steal a verified handle.
-- Apply after 229.

-- -----------------------------------------------------------------------------
-- Preserve verification before Spectrum rows are dropped
-- -----------------------------------------------------------------------------
DO $preserve$
DECLARE
  r record;
BEGIN
  IF to_regclass('public.spectrum_citizens') IS NULL THEN
    RETURN;
  END IF;

  PERFORM public.profiles_begin_privileged_update();

  FOR r IN
    SELECT
      s.user_id,
      nullif(trim(s.rsi_handle), '') AS handle,
      s.linked_at
    FROM public.spectrum_citizens s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE s.citizenid_sub IS NOT NULL
      AND NOT COALESCE(p.rsi_handle_verified, false)
  LOOP
    IF r.handle IS NOT NULL
       AND public.is_rsi_handle_available(r.handle, r.user_id) THEN
      UPDATE public.profiles
      SET
        rsi_handle = r.handle,
        rsi_handle_verified = true,
        rsi_handle_verified_at = COALESCE(rsi_handle_verified_at, r.linked_at, now()),
        updated_at = now()
      WHERE id = r.user_id
        AND COALESCE(rsi_handle_verified, false) = false;
    END IF;
  END LOOP;
END;
$preserve$;

-- -----------------------------------------------------------------------------
-- Bio-code challenge table (DEFINER / Edge only)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rsi_verify_challenges (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  handle text NOT NULL,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rsi_verify_challenges_code_format
    CHECK (code ~ '^DR-[A-Z0-9]{6}$')
);

CREATE INDEX IF NOT EXISTS rsi_verify_challenges_expires_idx
  ON public.rsi_verify_challenges (expires_at);

ALTER TABLE public.rsi_verify_challenges ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rsi_verify_challenges FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.rsi_verify_challenges IS
  'Short-lived RSI bio verification codes. Members read via issue/get RPCs; Edge uses service helpers.';

-- -----------------------------------------------------------------------------
-- Gates follow profiles.rsi_handle_verified only (no Citizen iD grace clock)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_rsi_verified_for_gates(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT COALESCE(p.rsi_handle_verified, false)
    FROM public.profiles p
    WHERE p.id = p_user_id
  ), false);
$$;

REVOKE ALL ON FUNCTION public.is_rsi_verified_for_gates(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_rsi_verified_for_gates(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public._friend_is_rsi_verified(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_rsi_verified_for_gates(p_user_id);
$$;

-- -----------------------------------------------------------------------------
-- Challenge RPCs (155 behavior: handle is saved only after verify)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.issue_rsi_verify_challenge(p_handle text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_handle text := nullif(trim(p_handle), '');
  v_code text;
  v_expires timestamptz := now() + interval '30 minutes';
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i int;
  v_part text := '';
  v_rand bytea := uuid_send(gen_random_uuid());
  v_current_handle text;
  v_current_verified boolean;
  v_live int;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  IF v_handle IS NULL OR length(v_handle) < 2 OR length(v_handle) > 64 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Enter a valid RSI handle');
  END IF;

  IF NOT public.is_rsi_handle_available(v_handle, v_uid) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'This RSI Handle is already verified by another user'
    );
  END IF;

  SELECT rsi_handle, COALESCE(rsi_handle_verified, false)
  INTO v_current_handle, v_current_verified
  FROM public.profiles
  WHERE id = v_uid;

  IF v_current_verified AND lower(COALESCE(v_current_handle, '')) = lower(v_handle) THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_verified', true,
      'handle', v_handle
    );
  END IF;

  IF v_current_verified THEN
    SELECT count(*)::int INTO v_live
    FROM public.custom_orders
    WHERE status IN ('accepted', 'in_progress', 'ready_for_pickup')
      AND (requester_id = v_uid OR assignee_id = v_uid);

    IF v_live > 0 THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Finish accepted orders before changing your RSI Handle.'
      );
    END IF;
  END IF;

  IF v_current_verified OR v_current_handle IS NOT NULL THEN
    PERFORM public.profiles_begin_privileged_update();
    UPDATE public.profiles
    SET
      rsi_handle = NULL,
      rsi_handle_verified = false,
      rsi_handle_verified_at = NULL,
      updated_at = now()
    WHERE id = v_uid;
  END IF;

  -- Bytes 0-5 of a v4 UUID are fully random; 256 % 32 = 0 keeps the pick unbiased.
  FOR v_i IN 0..5 LOOP
    v_part := v_part || substr(v_alphabet, 1 + (get_byte(v_rand, v_i) % 32), 1);
  END LOOP;
  v_code := 'DR-' || v_part;

  INSERT INTO public.rsi_verify_challenges (user_id, handle, code, expires_at, created_at)
  VALUES (v_uid, v_handle, v_code, v_expires, now())
  ON CONFLICT (user_id) DO UPDATE
  SET
    handle = EXCLUDED.handle,
    code = EXCLUDED.code,
    expires_at = EXCLUDED.expires_at,
    created_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'code', v_code,
    'handle', v_handle,
    'expires_at', v_expires,
    'cleared_previous', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_rsi_verify_challenge(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_rsi_verify_challenge(text) TO authenticated;

COMMENT ON FUNCTION public.issue_rsi_verify_challenge(text) IS
  'Issues a 30-minute RSI bio verification code. Does not set profiles.rsi_handle until verification succeeds; clears any prior handle when starting a new challenge.';

CREATE OR REPLACE FUNCTION public.get_my_rsi_verify_challenge()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.rsi_verify_challenges%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT * INTO v_row
  FROM public.rsi_verify_challenges
  WHERE user_id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'active', false);
  END IF;

  IF v_row.expires_at <= now() THEN
    DELETE FROM public.rsi_verify_challenges WHERE user_id = v_uid;
    RETURN jsonb_build_object('success', true, 'active', false, 'expired', true);
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'active', true,
    'code', v_row.code,
    'handle', v_row.handle,
    'expires_at', v_row.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_rsi_verify_challenge() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_rsi_verify_challenge() TO authenticated;

CREATE OR REPLACE FUNCTION public.service_get_rsi_verify_challenge(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.rsi_verify_challenges%ROWTYPE;
BEGIN
  IF coalesce(auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
  END IF;

  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User required');
  END IF;

  SELECT * INTO v_row
  FROM public.rsi_verify_challenges
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'No active verification code — request a new code first');
  END IF;

  IF v_row.expires_at <= now() THEN
    DELETE FROM public.rsi_verify_challenges WHERE user_id = p_user_id;
    RETURN jsonb_build_object('success', false, 'error', 'Verification code expired — request a new code');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'code', v_row.code,
    'handle', v_row.handle,
    'expires_at', v_row.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.service_get_rsi_verify_challenge(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.service_get_rsi_verify_challenge(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.service_clear_rsi_verify_challenge(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(auth.role(), '') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  DELETE FROM public.rsi_verify_challenges WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.service_clear_rsi_verify_challenge(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.service_clear_rsi_verify_challenge(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.clear_my_rsi_handle()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_live int;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT count(*)::int INTO v_live
  FROM public.custom_orders
  WHERE status IN ('accepted', 'in_progress', 'ready_for_pickup')
    AND (requester_id = v_uid OR assignee_id = v_uid);

  IF v_live > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Finish accepted orders before changing your RSI Handle.'
    );
  END IF;

  PERFORM public.profiles_begin_privileged_update();

  UPDATE public.profiles
  SET
    rsi_handle = NULL,
    rsi_handle_verified = false,
    rsi_handle_verified_at = NULL,
    updated_at = now()
  WHERE id = v_uid;

  DELETE FROM public.rsi_verify_challenges WHERE user_id = v_uid;

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.clear_my_rsi_handle() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clear_my_rsi_handle() TO authenticated;

COMMENT ON FUNCTION public.clear_my_rsi_handle() IS
  'Clears the caller RSI handle and verification so they can verify a new (or re-verify an old) handle.';

-- -----------------------------------------------------------------------------
-- Admin Panel: verified vs unverified members
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_list_members_by_verification(
  p_bucket text,
  p_limit integer DEFAULT 10,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bucket text := lower(btrim(COALESCE(p_bucket, '')));
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 50);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_users jsonb;
  v_total integer;
  v_rsi integer;
  v_unverified integer;
BEGIN
  PERFORM public.admin_require_officer();

  IF v_bucket NOT IN ('rsi_verified', 'unverified') THEN
    RAISE EXCEPTION 'Unknown member list';
  END IF;

  SELECT
    count(*) FILTER (WHERE COALESCE(p.rsi_handle_verified, false)),
    count(*) FILTER (WHERE NOT COALESCE(p.rsi_handle_verified, false))
  INTO v_rsi, v_unverified
  FROM public.profiles p
  WHERE p.role = 'member';

  SELECT count(*)
  INTO v_total
  FROM public.profiles p
  WHERE p.role = 'member'
    AND (
      (v_bucket = 'rsi_verified' AND COALESCE(p.rsi_handle_verified, false))
      OR (v_bucket = 'unverified' AND NOT COALESCE(p.rsi_handle_verified, false))
    );

  SELECT COALESCE(jsonb_agg(to_jsonb(row) ORDER BY row.created_at DESC, row.id), '[]'::jsonb)
  INTO v_users
  FROM (
    SELECT
      p.id,
      p.email,
      p.display_name,
      p.avatar_url,
      p.rsi_handle,
      p.rsi_handle_verified,
      p.rsi_handle_verified_at,
      p.role,
      p.created_at
    FROM public.profiles p
    WHERE p.role = 'member'
      AND (
        (v_bucket = 'rsi_verified' AND COALESCE(p.rsi_handle_verified, false))
        OR (v_bucket = 'unverified' AND NOT COALESCE(p.rsi_handle_verified, false))
      )
    ORDER BY p.created_at DESC, p.id
    LIMIT v_limit
    OFFSET v_offset
  ) row;

  RETURN jsonb_build_object(
    'users', COALESCE(v_users, '[]'::jsonb),
    'total', COALESCE(v_total, 0),
    'counts', jsonb_build_object(
      'rsi_verified', COALESCE(v_rsi, 0),
      'unverified', COALESCE(v_unverified, 0)
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_members_by_verification(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_members_by_verification(text, integer, integer) TO authenticated;

-- -----------------------------------------------------------------------------
-- Drop Citizen iD grace, cron, RPCs, and Spectrum tables
-- -----------------------------------------------------------------------------
DO $unschedule$
BEGIN
  PERFORM cron.unschedule('citizenid-demote-unlinked-officers');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$unschedule$;

DROP FUNCTION IF EXISTS public.citizenid_demote_unlinked_officers();
DROP FUNCTION IF EXISTS public.start_citizenid_legacy_grace();
DROP FUNCTION IF EXISTS public.get_my_spectrum();
DROP FUNCTION IF EXISTS public.upsert_spectrum_from_citizenid(
  uuid, text, text, text, text, text, date, text, text, text[], text, boolean, jsonb, text, text
);
DROP FUNCTION IF EXISTS public.unlink_my_citizenid();
DROP FUNCTION IF EXISTS public.take_citizenid_refresh_token(uuid);
DROP FUNCTION IF EXISTS public.admin_get_citizenid_stats(uuid);
DROP FUNCTION IF EXISTS public.admin_citizenid_linked_user_ids(uuid[]);
DROP FUNCTION IF EXISTS public.admin_citizenid_claim_is_secret(text);
DROP FUNCTION IF EXISTS public.spectrum_grace_ends_at();
DROP FUNCTION IF EXISTS public.citizenid_new_bio_blocked();

DROP TABLE IF EXISTS public.spectrum_oauth_tokens;
DROP TABLE IF EXISTS public.spectrum_oauth_pending;
DROP TABLE IF EXISTS public.spectrum_citizen_orgs;
DROP TABLE IF EXISTS public.spectrum_citizens;

ALTER TABLE public.site_settings
  DROP COLUMN IF EXISTS spectrum_legacy_grace_ends_at;

DELETE FROM public.whats_new_entries
WHERE issue_key = 'site:org-features-coming-soon';
