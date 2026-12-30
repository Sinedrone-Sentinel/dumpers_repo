-- 253: Command Tent. Per-field share and view maps, plus share_status / view_status.
--   Missing field keys follow the group toggle. Wallet share stays off by default.
--   The shared copy keeps only fields the cards show, and only when that field is shared.
-- Apply after 252. No Edge Function change.

ALTER TABLE public.command_tent_share_prefs
  ADD COLUMN IF NOT EXISTS share_status boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS view_status boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS share_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS view_fields jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.command_tent_field_on(p_fields jsonb, p_key text, p_group boolean, p_default boolean)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_fields ? p_key THEN coalesce((p_fields ->> p_key)::boolean, p_default)
    ELSE coalesce(p_group, p_default)
  END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_pick_fields(p_src jsonb, p_fields jsonb, p_group boolean, p_default boolean, p_map jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_out jsonb := '{}'::jsonb;
  v_from text;
  v_key text;
BEGIN
  IF p_src IS NULL OR jsonb_typeof(p_src) <> 'object' THEN
    RETURN NULL;
  END IF;
  FOR v_from, v_key IN SELECT key, value FROM jsonb_each_text(p_map) LOOP
    IF p_src ? v_from AND public.command_tent_field_on(p_fields, v_key, p_group, p_default) THEN
      v_out := v_out || jsonb_build_object(v_from, p_src -> v_from);
    END IF;
  END LOOP;
  IF v_out = '{}'::jsonb THEN
    RETURN NULL;
  END IF;
  RETURN v_out;
END;
$$;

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
  v_part jsonb;
  k text;
BEGIN
  SELECT * INTO t FROM public.command_tent_telemetry WHERE user_id = p_user;
  SELECT * INTO pr FROM public.command_tent_share_prefs WHERE user_id = p_user;

  IF t.user_id IS NULL OR NOT coalesce(pr.share_enabled, true) THEN
    DELETE FROM public.command_tent_telemetry_live WHERE user_id = p_user;
    RETURN;
  END IF;

  IF jsonb_typeof(t.frame -> 'status') = 'object' THEN
    FOREACH k IN ARRAY ARRAY['game', 'life'] LOOP
      IF jsonb_typeof(t.frame -> 'status' -> k) IN ('string', 'boolean') THEN
        v_status := v_status || jsonb_build_object(k, t.frame -> 'status' -> k);
      END IF;
    END LOOP;
    FOREACH k IN ARRAY ARRAY['menu_open', 'locomotion', 'crew_role', 'operator_mode'] LOOP
      IF jsonb_typeof(t.frame -> 'status' -> k) IN ('string', 'boolean')
         AND public.command_tent_field_on(coalesce(pr.share_fields, '{}'::jsonb), 'status.' || k, pr.share_status, true) THEN
        v_status := v_status || jsonb_build_object(k, t.frame -> 'status' -> k);
      END IF;
    END LOOP;
  END IF;
  v := jsonb_build_object('status', v_status);

  v_part := public.command_tent_pick_fields(t.frame -> 'vitals', coalesce(pr.share_fields, '{}'::jsonb), pr.share_vitals, true,
    '{"health":"vitals.health","oxygen":"vitals.oxygen","hunger":"vitals.hunger","thirst":"vitals.thirst","body_temp":"vitals.body_temp","heart_rate":"vitals.heart_rate","gravity":"vitals.gravity","pressure":"vitals.pressure","intoxication":"vitals.intoxication"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('vitals', v_part); END IF;

  IF t.frame ? 'location' AND public.command_tent_field_on(coalesce(pr.share_fields, '{}'::jsonb), 'location.path', pr.share_location, true) THEN
    v_part := jsonb_build_object('path', t.frame -> 'location' -> 'path');
    IF public.command_tent_field_on(coalesce(pr.share_fields, '{}'::jsonb), 'location.armistice', pr.share_location, true)
       AND t.frame -> 'location' ? 'armistice' THEN
      v_part := v_part || jsonb_build_object('armistice', t.frame -> 'location' -> 'armistice');
    END IF;
    v := v || jsonb_build_object('location', v_part);
  ELSIF t.frame ? 'location' AND public.command_tent_field_on(coalesce(pr.share_fields, '{}'::jsonb), 'location.armistice', pr.share_location, true) THEN
    v := v || jsonb_build_object('location', jsonb_build_object('armistice', t.frame -> 'location' -> 'armistice'));
  END IF;

  v_part := public.command_tent_pick_fields(t.frame -> 'ship', coalesce(pr.share_fields, '{}'::jsonb), pr.share_ship, true,
    '{"name":"ship.name","class_name":"ship.name","hull":"ship.hull","shield":"ship.shield","hydrogen":"ship.hydrogen","quantum_fuel":"ship.quantum_fuel","heading":"ship.heading","speed":"ship.speed","altitude":"ship.altitude","g":"ship.g","boost":"ship.boost","boost_reserves":"ship.boost"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('ship', v_part); END IF;

  v_part := public.command_tent_pick_fields(t.frame -> 'quantum', coalesce(pr.share_fields, '{}'::jsonb), pr.share_quantum, true,
    '{"state":"quantum.state","destination":"quantum.destination","eta_s":"quantum.eta_s","spool":"quantum.spool"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('quantum', v_part); END IF;

  v_part := public.command_tent_pick_fields(t.frame -> 'weapons', coalesce(pr.share_fields, '{}'::jsonb), pr.share_weapons, true,
    '{"preset":"weapons.preset","ready":"weapons.ready","total":"weapons.total","flares":"weapons.flares","chaff":"weapons.chaff","names":"weapons.names"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('weapons', v_part); END IF;

  v_part := public.command_tent_pick_fields(t.frame -> 'contract', coalesce(pr.share_fields, '{}'::jsonb), pr.share_contract, true,
    '{"title":"contract.title","done":"contract.done","total":"contract.total"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('contract', v_part); END IF;

  IF t.frame ? 'crimestat' AND public.command_tent_field_on(coalesce(pr.share_fields, '{}'::jsonb), 'crimestat.level', pr.share_crimestat, true) THEN
    v := v || jsonb_build_object('crimestat', t.frame -> 'crimestat');
  END IF;
  IF t.frame ? 'wallet' AND public.command_tent_field_on(coalesce(pr.share_fields, '{}'::jsonb), 'wallet.auec', pr.share_wallet, false) THEN
    v := v || jsonb_build_object('wallet', t.frame -> 'wallet');
  END IF;

  v_part := public.command_tent_pick_fields(t.frame -> 'connection', coalesce(pr.share_fields, '{}'::jsonb), pr.share_connection, true,
    '{"ping_ms":"connection.ping_ms","server_fps":"connection.server_fps","client_fps":"connection.client_fps","packet_loss":"connection.packet_loss"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('connection', v_part); END IF;

  v_part := public.command_tent_pick_fields(t.frame -> 'environment', coalesce(pr.share_fields, '{}'::jsonb), pr.share_environment, true,
    '{"external_temp":"environment.external_temp","radiation":"environment.radiation","breathable":"environment.breathable"}'::jsonb);
  IF v_part IS NOT NULL THEN v := v || jsonb_build_object('environment', v_part); END IF;

  INSERT INTO public.command_tent_telemetry_live (user_id, frame, received_at)
  VALUES (p_user, v, t.received_at)
  ON CONFLICT (user_id) DO UPDATE
  SET frame = EXCLUDED.frame,
      received_at = EXCLUDED.received_at;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_refresh_live(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_field_on(jsonb, text, boolean, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_pick_fields(jsonb, jsonb, boolean, boolean, jsonb) FROM PUBLIC, anon, authenticated;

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
    'share_enabled', 'share_status', 'share_vitals', 'share_location', 'share_ship', 'share_quantum', 'share_weapons',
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

  IF p_prefs ? 'share_fields' AND jsonb_typeof(p_prefs -> 'share_fields') = 'object' THEN
    UPDATE public.command_tent_share_prefs
    SET share_fields = p_prefs -> 'share_fields', updated_at = now()
    WHERE user_id = v_uid;
  END IF;

  SELECT * INTO v_row FROM public.command_tent_share_prefs WHERE user_id = v_uid;
  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.set_command_tent_share_prefs(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_command_tent_share_prefs(jsonb) TO authenticated;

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
    'view_status', 'view_vitals', 'view_location', 'view_ship', 'view_quantum', 'view_qt_eta', 'view_weapons',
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

  IF p_prefs ? 'view_fields' AND jsonb_typeof(p_prefs -> 'view_fields') = 'object' THEN
    UPDATE public.command_tent_share_prefs
    SET view_fields = p_prefs -> 'view_fields', updated_at = now()
    WHERE user_id = v_uid;
  END IF;

  SELECT * INTO v_row FROM public.command_tent_share_prefs WHERE user_id = v_uid;
  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.set_command_tent_view_prefs(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_command_tent_view_prefs(jsonb) TO authenticated;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT user_id FROM public.command_tent_telemetry LOOP
    PERFORM public.command_tent_refresh_live(r.user_id);
  END LOOP;
END;
$$;
