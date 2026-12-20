-- 245: Command Tent carries the rest of the game telemetry, and each member chooses
--   what they themselves see, separately from what friends and team receive.
--   New frame group: environment. Ship, weapons, quantum, vitals and connection gain fields.
--   view_* columns (default on) only hide sections on the member's own page.
--   Upload accepts the environment group and frames up to 16 KB.
-- Apply after 244. No Edge Function change.

ALTER TABLE public.command_tent_share_prefs
  ADD COLUMN IF NOT EXISTS share_environment boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_vitals boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_location boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_ship boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_quantum boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_weapons boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_contract boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_crimestat boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_wallet boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_connection boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_environment boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.command_tent_refresh_live(p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t record;
  pr record;
  v jsonb;
  v_status jsonb := '{}'::jsonb;
  k text;
BEGIN
  SELECT * INTO t FROM public.command_tent_telemetry WHERE user_id = p_user;
  SELECT * INTO pr FROM public.command_tent_share_prefs WHERE user_id = p_user;

  IF t.user_id IS NULL OR NOT coalesce(pr.share_enabled, true) THEN
    DELETE FROM public.command_tent_telemetry_live WHERE user_id = p_user;
    RETURN;
  END IF;

  -- Status is always shared, so only these fields are kept.
  IF jsonb_typeof(t.frame -> 'status') = 'object' THEN
    FOREACH k IN ARRAY ARRAY['game', 'game_mode', 'menu_open', 'life', 'locomotion', 'seat', 'crew_role', 'operator_mode'] LOOP
      IF jsonb_typeof(t.frame -> 'status' -> k) IN ('string', 'boolean') THEN
        v_status := v_status || jsonb_build_object(k, t.frame -> 'status' -> k);
      END IF;
    END LOOP;
  END IF;
  v := jsonb_build_object('status', v_status);

  IF coalesce(pr.share_vitals, true) AND t.frame ? 'vitals' THEN
    v := v || jsonb_build_object('vitals', t.frame -> 'vitals');
  END IF;
  IF coalesce(pr.share_location, true) AND t.frame ? 'location' THEN
    v := v || jsonb_build_object('location', (t.frame -> 'location') - 'shard');
  END IF;
  IF coalesce(pr.share_ship, true) AND t.frame ? 'ship' THEN
    v := v || jsonb_build_object('ship', t.frame -> 'ship');
  END IF;
  IF coalesce(pr.share_quantum, true) AND t.frame ? 'quantum' THEN
    v := v || jsonb_build_object('quantum', t.frame -> 'quantum');
  END IF;
  IF coalesce(pr.share_weapons, true) AND t.frame ? 'weapons' THEN
    v := v || jsonb_build_object('weapons', t.frame -> 'weapons');
  END IF;
  IF coalesce(pr.share_contract, true) AND t.frame ? 'contract' THEN
    v := v || jsonb_build_object('contract', t.frame -> 'contract');
  END IF;
  IF coalesce(pr.share_crimestat, true) AND t.frame ? 'crimestat' THEN
    v := v || jsonb_build_object('crimestat', t.frame -> 'crimestat');
  END IF;
  IF coalesce(pr.share_wallet, false) AND t.frame ? 'wallet' THEN
    v := v || jsonb_build_object('wallet', t.frame -> 'wallet');
  END IF;
  IF coalesce(pr.share_connection, true) AND t.frame ? 'connection' THEN
    v := v || jsonb_build_object('connection', t.frame -> 'connection');
  END IF;
  IF coalesce(pr.share_environment, true) AND t.frame ? 'environment' THEN
    v := v || jsonb_build_object('environment', t.frame -> 'environment');
  END IF;

  INSERT INTO public.command_tent_telemetry_live (user_id, frame, received_at)
  VALUES (p_user, v, t.received_at)
  ON CONFLICT (user_id) DO UPDATE
  SET frame = EXCLUDED.frame,
      received_at = EXCLUDED.received_at;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_refresh_live(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_command_tent_share_prefs(p_prefs jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  k text;
  v_keys text[] := ARRAY[
    'share_enabled', 'share_vitals', 'share_location', 'share_ship', 'share_quantum', 'share_weapons',
    'share_contract', 'share_crimestat', 'share_wallet', 'share_connection', 'share_environment'
  ];
  v_row public.command_tent_share_prefs;
BEGIN
  IF v_uid IS NULL OR NOT public.command_tent_can_use(v_uid) THEN
    RAISE EXCEPTION 'Command Tent is not available for this account' USING ERRCODE = '42501';
  END IF;
  IF p_prefs IS NULL OR jsonb_typeof(p_prefs) <> 'object' THEN
    RAISE EXCEPTION 'Invalid share settings' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.command_tent_share_prefs (user_id) VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  FOREACH k IN ARRAY v_keys LOOP
    IF p_prefs ? k AND jsonb_typeof(p_prefs -> k) = 'boolean' THEN
      EXECUTE format(
        'UPDATE public.command_tent_share_prefs SET %I = $1, updated_at = now() WHERE user_id = $2',
        k
      ) USING (p_prefs ->> k)::boolean, v_uid;
    END IF;
  END LOOP;

  SELECT * INTO v_row FROM public.command_tent_share_prefs WHERE user_id = v_uid;
  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.set_command_tent_share_prefs(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_command_tent_share_prefs(jsonb) TO authenticated;

-- What the member sees on their own page. Does not change the shared copy.
CREATE OR REPLACE FUNCTION public.set_command_tent_view_prefs(p_prefs jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  k text;
  v_keys text[] := ARRAY[
    'view_vitals', 'view_location', 'view_ship', 'view_quantum', 'view_weapons',
    'view_contract', 'view_crimestat', 'view_wallet', 'view_connection', 'view_environment'
  ];
  v_row public.command_tent_share_prefs;
BEGIN
  IF v_uid IS NULL OR NOT public.command_tent_can_use(v_uid) THEN
    RAISE EXCEPTION 'Command Tent is not available for this account' USING ERRCODE = '42501';
  END IF;
  IF p_prefs IS NULL OR jsonb_typeof(p_prefs) <> 'object' THEN
    RAISE EXCEPTION 'Invalid view settings' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.command_tent_share_prefs (user_id) VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  FOREACH k IN ARRAY v_keys LOOP
    IF p_prefs ? k AND jsonb_typeof(p_prefs -> k) = 'boolean' THEN
      EXECUTE format(
        'UPDATE public.command_tent_share_prefs SET %I = $1, updated_at = now() WHERE user_id = $2',
        k
      ) USING (p_prefs ->> k)::boolean, v_uid;
    END IF;
  END LOOP;

  SELECT * INTO v_row FROM public.command_tent_share_prefs WHERE user_id = v_uid;
  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.set_command_tent_view_prefs(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_command_tent_view_prefs(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_upload_telemetry(p_api_key text, p_frame jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_handle text;
  v_last timestamptz;
  v_clean jsonb := '{}'::jsonb;
  v_exposure text;
  v_actions text;
  k text;
BEGIN
  IF p_api_key IS NULL OR p_api_key !~ '^dr_[0-9a-f]{20,128}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_key');
  END IF;

  SELECT user_id INTO v_uid FROM public.user_api_keys WHERE api_key = p_api_key;
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_key');
  END IF;

  IF NOT public.command_tent_can_use(v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_allowed');
  END IF;

  IF p_frame IS NULL OR jsonb_typeof(p_frame) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_frame');
  END IF;
  IF octet_length(p_frame::text) > 16384 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'too_large');
  END IF;

  SELECT rsi_handle INTO v_handle FROM public.profiles WHERE id = v_uid;
  IF lower(coalesce(p_frame ->> 'player', '')) <> lower(coalesce(v_handle, '')) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'handle_mismatch');
  END IF;

  IF jsonb_typeof(p_frame -> 'status') IS DISTINCT FROM 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_frame');
  END IF;

  SELECT received_at INTO v_last FROM public.command_tent_telemetry WHERE user_id = v_uid;
  IF v_last IS NOT NULL AND v_last > now() - interval '1 second' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'rate_limited');
  END IF;

  FOREACH k IN ARRAY ARRAY[
    'status', 'vitals', 'location', 'ship', 'quantum', 'weapons',
    'contract', 'crimestat', 'wallet', 'connection', 'environment'
  ] LOOP
    IF jsonb_typeof(p_frame -> k) = 'object' THEN
      v_clean := v_clean || jsonb_build_object(k, p_frame -> k);
    END IF;
  END LOOP;

  INSERT INTO public.command_tent_telemetry (user_id, frame, received_at)
  VALUES (v_uid, v_clean, now())
  ON CONFLICT (user_id) DO UPDATE
  SET frame = EXCLUDED.frame,
      received_at = EXCLUDED.received_at;

  v_exposure := p_frame ->> 'exposure';
  v_actions := p_frame ->> 'actions_enabled';
  IF v_exposure IN ('local', 'external') THEN
    INSERT INTO public.command_tent_client_status (user_id, exposure, actions_enabled, checked_at)
    VALUES (
      v_uid,
      v_exposure,
      CASE WHEN v_actions IN ('true', 'false') THEN v_actions ELSE 'unknown' END,
      now()
    )
    ON CONFLICT (user_id) DO UPDATE
    SET exposure = EXCLUDED.exposure,
        actions_enabled = EXCLUDED.actions_enabled,
        checked_at = EXCLUDED.checked_at;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_upload_telemetry(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.command_tent_upload_telemetry(text, jsonb) TO anon, authenticated;
