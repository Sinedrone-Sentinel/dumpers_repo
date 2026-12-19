-- 236: Command Tent step 3. Teammates see each other's shared telemetry by post.
--   Commander:      everyone in the team (platoon leaders, then drill down).
--   Platoon leader: the Commander, the other platoon leaders, and everyone in their platoon.
--   Squad leader:   their platoon leader, the other squad leaders in that platoon, their squad.
--   Squad member:   their squad leader and squad mates.
--   Unassigned:     whoever they landed under (platoon leader, or the Commander).
-- Friends still see each other as before (233). Only the share-filtered live row is ever read.
-- The roster now also returns a different_shard flag. Shard ids are compared here and never sent.
-- Apply after 235.

CREATE OR REPLACE FUNCTION public.command_tent_team_can_view(p_viewer uuid, p_target uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  vm public.command_tent_members%ROWTYPE;
  tm public.command_tent_members%ROWTYPE;
  v_commander uuid;
  v_platoon uuid;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF p_viewer IS NULL OR p_target IS NULL OR p_viewer = p_target THEN
    RETURN false;
  END IF;
  SELECT * INTO vm FROM public.command_tent_members WHERE user_id = p_viewer;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  SELECT * INTO tm FROM public.command_tent_members WHERE user_id = p_target AND team_id = vm.team_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  SELECT commander_id INTO v_commander FROM public.command_tent_teams WHERE id = vm.team_id;

  IF p_viewer = v_commander THEN
    RETURN true;
  END IF;

  SELECT id INTO v_platoon FROM public.command_tent_platoons WHERE team_id = vm.team_id AND leader_id = p_viewer;
  IF v_platoon IS NOT NULL THEN
    IF p_target = v_commander
       OR tm.platoon_id = v_platoon
       OR EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE team_id = vm.team_id AND leader_id = p_target)
       OR EXISTS (SELECT 1 FROM public.command_tent_squads WHERE platoon_id = v_platoon AND leader_id = p_target) THEN
      RETURN true;
    END IF;
  END IF;

  FOR sq IN SELECT * FROM public.command_tent_squads WHERE team_id = vm.team_id AND leader_id = p_viewer LOOP
    IF tm.squad_id = sq.id
       OR EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE id = sq.platoon_id AND leader_id = p_target)
       OR EXISTS (SELECT 1 FROM public.command_tent_squads WHERE platoon_id = sq.platoon_id AND leader_id = p_target) THEN
      RETURN true;
    END IF;
  END LOOP;

  IF vm.squad_id IS NOT NULL THEN
    RETURN tm.squad_id = vm.squad_id
      OR EXISTS (SELECT 1 FROM public.command_tent_squads WHERE id = vm.squad_id AND leader_id = p_target);
  ELSIF vm.platoon_id IS NOT NULL THEN
    RETURN EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE id = vm.platoon_id AND leader_id = p_target);
  END IF;
  RETURN p_target = v_commander;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_team_can_view(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Yourself, an accepted friend, or a teammate your post lets you see.
CREATE OR REPLACE FUNCTION public.command_tent_can_view_row(p_target uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND public.command_tent_can_use(auth.uid())
    AND (
      p_target = auth.uid()
      OR public.command_tent_are_friends(auth.uid(), p_target)
      OR public.command_tent_team_can_view(auth.uid(), p_target)
    );
$$;

REVOKE ALL ON FUNCTION public.command_tent_can_view_row(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_can_view_row(uuid) TO authenticated;

-- True only when both people send a shard and it differs, and the target shares location.
CREATE OR REPLACE FUNCTION public.command_tent_different_shard(p_viewer uuid, p_target uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT (mine.frame -> 'location' ->> 'shard') <> (theirs.frame -> 'location' ->> 'shard')
    FROM public.command_tent_telemetry mine
    JOIN public.command_tent_telemetry theirs ON theirs.user_id = p_target
    JOIN public.command_tent_telemetry_live shared ON shared.user_id = p_target AND shared.frame ? 'location'
    WHERE mine.user_id = p_viewer
      AND p_viewer <> p_target
      AND NULLIF(mine.frame -> 'location' ->> 'shard', '') IS NOT NULL
      AND NULLIF(theirs.frame -> 'location' ->> 'shard', '') IS NOT NULL
  ), false);
$$;

REVOKE ALL ON FUNCTION public.command_tent_different_shard(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- The caller, accepted friends, and the teammates the caller may see, each with their shared
-- live frame. is_friend and is_teammate say which view each person belongs in.
CREATE OR REPLACE FUNCTION public.get_command_tent_roster()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_team uuid;
BEGIN
  IF v_me IS NULL OR NOT public.command_tent_can_use(v_me) THEN
    RAISE EXCEPTION 'Command Tent is not available for this account' USING ERRCODE = '42501';
  END IF;
  v_team := public.command_tent_team_of(v_me);

  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'user_id', u.id,
      'handle', public.friend_rsi_label(u.id),
      'is_self', u.id = v_me,
      'is_friend', public.command_tent_are_friends(v_me, u.id),
      'is_teammate', u.id <> v_me AND public.command_tent_team_can_view(v_me, u.id),
      'different_shard', public.command_tent_different_shard(v_me, u.id),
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
      UNION
      SELECT m.user_id
      FROM public.command_tent_members m
      WHERE v_team IS NOT NULL
        AND m.team_id = v_team
        AND public.command_tent_team_can_view(v_me, m.user_id)
    ) u
    LEFT JOIN public.command_tent_telemetry_live l ON l.user_id = u.id
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.get_command_tent_roster() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_command_tent_roster() TO authenticated;
