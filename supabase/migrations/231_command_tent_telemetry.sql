-- 231: Command Tent telemetry (step 1).
-- BP Dumper reads the game's local telemetry and uploads one reduced frame per member.
-- Testing access: officer or super-admin with a verified RSI handle only.
-- Apply after 230.
--
-- Reads:  members select their OWN rows only (full frame for their stats bar, filtered
--         frame in the live table). Team-based reads arrive with the teams migration.
-- Writes: DEFINER functions only. No client write grants.

-- -----------------------------------------------------------------------------
-- Access gate (one place; widen here when Command Tent opens to all members)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_can_use(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_uid
      AND p.role IN ('officer', 'super-admin')
      AND p.rsi_handle_verified IS TRUE
      AND coalesce(trim(p.rsi_handle), '') <> ''
  );
$$;

REVOKE ALL ON FUNCTION public.command_tent_can_use(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.command_tent_can_use(uuid) TO service_role;

-- No-argument wrappers for RLS policies and the page. They only ever answer about the caller.
CREATE OR REPLACE FUNCTION public.command_tent_me_allowed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND public.command_tent_can_use(auth.uid());
$$;

REVOKE ALL ON FUNCTION public.command_tent_me_allowed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_me_allowed() TO authenticated;

-- Can the caller see this person's live row? Yourself only until teams exist.
CREATE OR REPLACE FUNCTION public.command_tent_can_view_row(p_target uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_target = auth.uid()
    AND public.command_tent_can_use(auth.uid());
$$;

REVOKE ALL ON FUNCTION public.command_tent_can_view_row(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_can_view_row(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.command_tent_telemetry (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  frame jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.command_tent_share_prefs (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  share_vitals boolean NOT NULL DEFAULT true,
  share_location boolean NOT NULL DEFAULT true,
  share_ship boolean NOT NULL DEFAULT true,
  share_quantum boolean NOT NULL DEFAULT true,
  share_weapons boolean NOT NULL DEFAULT true,
  share_contract boolean NOT NULL DEFAULT true,
  share_crimestat boolean NOT NULL DEFAULT true,
  share_wallet boolean NOT NULL DEFAULT false,
  share_connection boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.command_tent_telemetry_live (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  frame jsonb NOT NULL,
  received_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS public.command_tent_client_status (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  exposure text NOT NULL CHECK (exposure IN ('local', 'external', 'unknown')),
  actions_enabled text NOT NULL CHECK (actions_enabled IN ('true', 'false', 'unknown')),
  checked_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.command_tent_telemetry IS
  'Latest full telemetry frame per member. Readable only by that member (stats bar). Never by teammates.';
COMMENT ON TABLE public.command_tent_telemetry_live IS
  'Share-filtered copy of the frame, the only telemetry other members will ever receive.';
COMMENT ON TABLE public.command_tent_client_status IS
  'Own network exposure result from BP Dumper. Never copied to the live table.';

ALTER TABLE public.command_tent_telemetry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_share_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_telemetry_live ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_client_status ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.command_tent_telemetry FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_share_prefs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_telemetry_live FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_client_status FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.command_tent_telemetry TO authenticated;
GRANT SELECT ON TABLE public.command_tent_share_prefs TO authenticated;
GRANT SELECT ON TABLE public.command_tent_telemetry_live TO authenticated;
GRANT SELECT ON TABLE public.command_tent_client_status TO authenticated;

DROP POLICY IF EXISTS command_tent_telemetry_select_own ON public.command_tent_telemetry;
CREATE POLICY command_tent_telemetry_select_own
  ON public.command_tent_telemetry FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.command_tent_me_allowed());

DROP POLICY IF EXISTS command_tent_share_prefs_select_own ON public.command_tent_share_prefs;
CREATE POLICY command_tent_share_prefs_select_own
  ON public.command_tent_share_prefs FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.command_tent_me_allowed());

DROP POLICY IF EXISTS command_tent_live_select_visible ON public.command_tent_telemetry_live;
CREATE POLICY command_tent_live_select_visible
  ON public.command_tent_telemetry_live FOR SELECT TO authenticated
  USING (public.command_tent_can_view_row(user_id));

DROP POLICY IF EXISTS command_tent_client_status_select_own ON public.command_tent_client_status;
CREATE POLICY command_tent_client_status_select_own
  ON public.command_tent_client_status FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.command_tent_me_allowed());

-- -----------------------------------------------------------------------------
-- Share filtering: only enabled groups reach the live table
-- -----------------------------------------------------------------------------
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
BEGIN
  SELECT * INTO t FROM public.command_tent_telemetry WHERE user_id = p_user;
  IF NOT FOUND THEN
    DELETE FROM public.command_tent_telemetry_live WHERE user_id = p_user;
    RETURN;
  END IF;

  SELECT * INTO pr FROM public.command_tent_share_prefs WHERE user_id = p_user;

  -- Status is always shared.
  v := jsonb_build_object('status', coalesce(t.frame -> 'status', '{}'::jsonb));

  IF coalesce(pr.share_vitals, true) AND t.frame ? 'vitals' THEN
    v := v || jsonb_build_object('vitals', t.frame -> 'vitals');
  END IF;
  IF coalesce(pr.share_location, true) AND t.frame ? 'location' THEN
    -- The shard id never leaves the server; teams get a "different shard" flag later.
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

  INSERT INTO public.command_tent_telemetry_live (user_id, frame, received_at)
  VALUES (p_user, v, t.received_at)
  ON CONFLICT (user_id) DO UPDATE
  SET frame = EXCLUDED.frame,
      received_at = EXCLUDED.received_at;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_refresh_live(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_telemetry_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.command_tent_refresh_live(coalesce(NEW.user_id, OLD.user_id));
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_telemetry_after_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS command_tent_telemetry_refresh ON public.command_tent_telemetry;
CREATE TRIGGER command_tent_telemetry_refresh
  AFTER INSERT OR UPDATE OR DELETE ON public.command_tent_telemetry
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_telemetry_after_write();

DROP TRIGGER IF EXISTS command_tent_share_prefs_refresh ON public.command_tent_share_prefs;
CREATE TRIGGER command_tent_share_prefs_refresh
  AFTER INSERT OR UPDATE ON public.command_tent_share_prefs
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_telemetry_after_write();

-- -----------------------------------------------------------------------------
-- Share toggles (own row)
-- -----------------------------------------------------------------------------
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
    'share_vitals', 'share_location', 'share_ship', 'share_quantum', 'share_weapons',
    'share_contract', 'share_crimestat', 'share_wallet', 'share_connection'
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

-- -----------------------------------------------------------------------------
-- Upload from BP Dumper (dr_ key, no login session)
-- -----------------------------------------------------------------------------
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
  IF octet_length(p_frame::text) > 8192 THEN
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

  -- Keep only known groups so the app cannot store anything else.
  FOREACH k IN ARRAY ARRAY[
    'status', 'vitals', 'location', 'ship', 'quantum', 'weapons',
    'contract', 'crimestat', 'wallet', 'connection'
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

CREATE OR REPLACE FUNCTION public.command_tent_clear_telemetry(p_api_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  IF p_api_key IS NULL OR p_api_key !~ '^dr_[0-9a-f]{20,128}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_key');
  END IF;
  SELECT user_id INTO v_uid FROM public.user_api_keys WHERE api_key = p_api_key;
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_key');
  END IF;
  DELETE FROM public.command_tent_telemetry WHERE user_id = v_uid;
  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_clear_telemetry(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.command_tent_clear_telemetry(text) TO anon, authenticated;

-- Everything the caller may see (page load and Realtime reconnect).
CREATE OR REPLACE FUNCTION public.get_command_tent_live()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    jsonb_agg(jsonb_build_object('user_id', l.user_id, 'frame', l.frame, 'received_at', l.received_at)),
    '[]'::jsonb
  )
  FROM public.command_tent_telemetry_live l
  WHERE public.command_tent_can_view_row(l.user_id);
$$;

REVOKE ALL ON FUNCTION public.get_command_tent_live() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_command_tent_live() TO authenticated;

-- -----------------------------------------------------------------------------
-- Stale rows: no frame or heartbeat for 10 minutes
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_stale_command_tent_telemetry()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.command_tent_telemetry
  WHERE received_at < now() - interval '10 minutes';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_stale_command_tent_telemetry() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_stale_command_tent_telemetry() TO service_role;

DO $command_tent_cron$
BEGIN
  BEGIN
    PERFORM cron.unschedule('cleanup-command-tent-telemetry');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  PERFORM cron.schedule(
    'cleanup-command-tent-telemetry',
    '*/5 * * * *',
    $cmd$SELECT public.cleanup_stale_command_tent_telemetry()$cmd$
  );
EXCEPTION
  WHEN undefined_table THEN
    RAISE NOTICE
      'pg_cron not available — schedule manually: SELECT cron.schedule(''cleanup-command-tent-telemetry'', ''*/5 * * * *'', $cmd$SELECT public.cleanup_stale_command_tent_telemetry()$cmd$);';
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not schedule Command Tent telemetry cleanup cron: %', SQLERRM;
END;
$command_tent_cron$;

-- -----------------------------------------------------------------------------
-- Realtime
-- -----------------------------------------------------------------------------
DO $command_tent_rt$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'command_tent_telemetry', 'command_tent_telemetry_live', 'command_tent_client_status'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END
$command_tent_rt$;
