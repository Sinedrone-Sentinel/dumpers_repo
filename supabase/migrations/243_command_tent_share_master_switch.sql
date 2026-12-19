-- 243: Command Tent master switch for sharing telemetry.
--   share_enabled (default on) turns off everything other members receive without touching the
--   per-group share settings. Off removes the shared copy, so friends and teammates see No signal
--   and role tasks stop ticking; the member still sees their own full frame.
--   The settings row joins Realtime (RLS already limits it to its owner) so every open page and
--   the Friends menu stay in step.
-- Apply after 242.

ALTER TABLE public.command_tent_share_prefs
  ADD COLUMN IF NOT EXISTS share_enabled boolean NOT NULL DEFAULT true;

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
    FOREACH k IN ARRAY ARRAY['game', 'menu_open', 'life', 'locomotion', 'seat', 'crew_role', 'operator_mode'] LOOP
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
    -- The shard id never leaves the server; teammates get a "different shard" flag instead.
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

DO $command_tent_share_rt$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'command_tent_share_prefs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.command_tent_share_prefs;
  END IF;
END
$command_tent_share_rt$;
