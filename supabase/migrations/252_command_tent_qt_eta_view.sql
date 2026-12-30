-- 252: Command Tent. Adds view_qt_eta (default on) so a member can hide the
--   quantum travel timer on their own stats bar. Friends and team still see
--   the ETA on the expanded Quantum row when Quantum is shared.
-- Apply after 251. No Edge Function change.

ALTER TABLE public.command_tent_share_prefs
  ADD COLUMN IF NOT EXISTS view_qt_eta boolean NOT NULL DEFAULT true;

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
    'view_vitals', 'view_location', 'view_ship', 'view_quantum', 'view_qt_eta', 'view_weapons',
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
