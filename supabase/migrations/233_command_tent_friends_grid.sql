-- 233: Command Tent friends grid (before anyone takes command).
-- An accepted friend sees your share-filtered live row, never the full frame.
-- Both sides still need Command Tent access (command_tent_can_use) to read anything.
-- Apply after 231.

CREATE OR REPLACE FUNCTION public.command_tent_are_friends(p_a uuid, p_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.friendships f
    WHERE f.status = 'accepted'
      AND f.user_low = LEAST(p_a, p_b)
      AND f.user_high = GREATEST(p_a, p_b)
  );
$$;

REVOKE ALL ON FUNCTION public.command_tent_are_friends(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Yourself, or an accepted friend. Teams widen this in a later migration.
CREATE OR REPLACE FUNCTION public.command_tent_can_view_row(p_target uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND public.command_tent_can_use(auth.uid())
    AND (p_target = auth.uid() OR public.command_tent_are_friends(auth.uid(), p_target));
$$;

REVOKE ALL ON FUNCTION public.command_tent_can_view_row(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_can_view_row(uuid) TO authenticated;

-- The caller and every accepted friend, with each person's shared live frame (null when none).
CREATE OR REPLACE FUNCTION public.get_command_tent_roster()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR NOT public.command_tent_can_use(v_me) THEN
    RAISE EXCEPTION 'Command Tent is not available for this account' USING ERRCODE = '42501';
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'user_id', u.id,
      'handle', public.friend_rsi_label(u.id),
      'is_self', u.id = v_me,
      'frame', l.frame,
      'received_at', l.received_at
    ))
    FROM (
      SELECT v_me AS id
      UNION
      SELECT CASE WHEN f.user_low = v_me THEN f.user_high ELSE f.user_low END
      FROM public.friendships f
      WHERE f.status = 'accepted'
        AND (f.user_low = v_me OR f.user_high = v_me)
    ) u
    LEFT JOIN public.command_tent_telemetry_live l ON l.user_id = u.id
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.get_command_tent_roster() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_command_tent_roster() TO authenticated;
