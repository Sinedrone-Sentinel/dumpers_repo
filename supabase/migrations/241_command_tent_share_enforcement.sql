-- 241: Command Tent share settings hold for every path another member can read.
--   1. The shared copy keeps only the known status fields. Status is always shared, so nothing
--      else a client puts in it (a location, a ship name) may ride along.
--   2. Role tasks are judged from the shared copy, not the full frame. "In role now" on a
--      Quantum traveling task no longer tells the team about quantum travel the member hides.
--      Turning a group off clears the flag on the next settings change or upload.
-- Apply after 240.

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
  IF NOT FOUND THEN
    DELETE FROM public.command_tent_telemetry_live WHERE user_id = p_user;
    RETURN;
  END IF;

  SELECT * INTO pr FROM public.command_tent_share_prefs WHERE user_id = p_user;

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

-- Runs after command_tent_refresh_live in the telemetry and share-settings triggers.
CREATE OR REPLACE FUNCTION public.command_tent_plan_eval_roles(p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_frame jsonb;
BEGIN
  IF p_user IS NULL THEN
    RETURN;
  END IF;
  SELECT frame INTO v_frame FROM public.command_tent_telemetry_live WHERE user_id = p_user;

  UPDATE public.command_tent_tasks t
  SET in_role_now = x.m,
      in_role_since = CASE WHEN x.m THEN coalesce(t.in_role_since, now()) ELSE NULL END,
      completed_at = CASE WHEN x.m AND t.completed_at IS NULL THEN now() ELSE t.completed_at END
  FROM public.command_tent_role_catalog c
  CROSS JOIN LATERAL (
    SELECT coalesce(
      v_frame -> 'status' ->> 'game' = 'in_game'
      AND CASE c.match_field
            WHEN 'quantum' THEN v_frame -> 'quantum' ->> 'state'
            ELSE v_frame -> 'status' ->> c.match_field
          END = c.match_value,
      false
    ) AS m
  ) x
  WHERE t.assignee_id = p_user
    AND t.kind = 'role'
    AND t.published_at IS NOT NULL
    AND c.key = t.role_key
    AND (t.in_role_now IS DISTINCT FROM x.m OR (x.m AND t.completed_at IS NULL));
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_eval_roles(uuid) FROM PUBLIC, anon, authenticated;

-- Rebuild every shared copy now so existing rows lose any extra status fields.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT user_id FROM public.command_tent_telemetry LOOP
    PERFORM public.command_tent_refresh_live(r.user_id);
    PERFORM public.command_tent_plan_eval_roles(r.user_id);
  END LOOP;
END;
$$;
