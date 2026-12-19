-- 237: Command Tent succession. When a leader steps down, leaves or is removed without
-- naming a successor, the next person in line takes the post:
--   Squad leader:   the squad member who joined the team first.
--   Platoon leader: the leader of the platoon's first squad (they keep that squad too), else
--                   the first unassigned person in the platoon, else anyone in the platoon.
-- The successor gets a bell notification. Relinquish with a chosen successor is unchanged.
-- Apply after 236.

CREATE OR REPLACE FUNCTION public.command_tent_vacate(p_team uuid, p_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_commander uuid;
  sq public.command_tent_squads%ROWTYPE;
  pl public.command_tent_platoons%ROWTYPE;
  v_next uuid;
BEGIN
  SELECT commander_id INTO v_commander FROM public.command_tent_teams WHERE id = p_team;

  FOR sq IN SELECT * FROM public.command_tent_squads WHERE team_id = p_team AND leader_id = p_uid LOOP
    SELECT m.user_id INTO v_next
    FROM public.command_tent_members m
    WHERE m.squad_id = sq.id AND m.user_id <> p_uid AND m.user_id IS DISTINCT FROM v_commander
    ORDER BY m.joined_at, m.user_id
    LIMIT 1;
    UPDATE public.command_tent_squads SET leader_id = v_next WHERE id = sq.id;
    IF v_next IS NOT NULL THEN
      PERFORM public.create_user_notification(
        v_next, 'command_tent_promoted', 'You lead a squad',
        'You are now Squad Leader of ' || sq.name || '.',
        jsonb_build_object('team_id', p_team, 'squad_id', sq.id)
      );
    END IF;
  END LOOP;

  FOR pl IN SELECT * FROM public.command_tent_platoons WHERE team_id = p_team AND leader_id = p_uid LOOP
    v_next := NULL;
    SELECT s.leader_id INTO v_next
    FROM public.command_tent_squads s
    WHERE s.platoon_id = pl.id
      AND s.leader_id IS NOT NULL
      AND s.leader_id <> p_uid
      AND s.leader_id IS DISTINCT FROM v_commander
      AND NOT EXISTS (SELECT 1 FROM public.command_tent_platoons o WHERE o.leader_id = s.leader_id)
    ORDER BY s.sort_order, s.created_at
    LIMIT 1;
    IF v_next IS NULL THEN
      SELECT m.user_id INTO v_next
      FROM public.command_tent_members m
      WHERE m.platoon_id = pl.id AND m.user_id <> p_uid AND m.user_id IS DISTINCT FROM v_commander
      ORDER BY (m.squad_id IS NOT NULL), m.joined_at, m.user_id
      LIMIT 1;
    END IF;

    UPDATE public.command_tent_platoons SET leader_id = v_next WHERE id = pl.id;
    IF v_next IS NOT NULL THEN
      -- A promoted squad leader keeps their squad; a promoted squad member leaves theirs.
      UPDATE public.command_tent_members SET platoon_id = pl.id, squad_id = NULL WHERE user_id = v_next;
      PERFORM public.create_user_notification(
        v_next, 'command_tent_promoted', 'You lead a platoon',
        'You are now Platoon Leader of ' || pl.name || '.',
        jsonb_build_object('team_id', p_team, 'platoon_id', pl.id)
      );
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_vacate(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_step_down()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me) THEN
    RAISE EXCEPTION 'Hand over command or disband the team instead';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE team_id = v_team AND leader_id = v_me)
     AND NOT EXISTS (SELECT 1 FROM public.command_tent_squads WHERE team_id = v_team AND leader_id = v_me) THEN
    RAISE EXCEPTION 'You do not hold a post';
  END IF;
  PERFORM public.command_tent_vacate(v_team, v_me);
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_leave()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_team uuid := public.command_tent_team_of(auth.uid());
BEGIN
  IF v_me IS NULL OR v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me) THEN
    RAISE EXCEPTION 'Hand over command or disband the team first';
  END IF;
  PERFORM public.command_tent_vacate(v_team, v_me);
  DELETE FROM public.command_tent_members WHERE user_id = v_me;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_remove_member(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander can remove someone';
  END IF;
  IF p_user_id = v_me THEN
    RAISE EXCEPTION 'Use Relinquish or Disband for yourself';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = p_user_id AND team_id = v_team) THEN
    RAISE EXCEPTION 'That person is not in your team';
  END IF;
  PERFORM public.command_tent_vacate(v_team, p_user_id);
  DELETE FROM public.command_tent_members WHERE user_id = p_user_id;

  PERFORM public.create_user_notification(
    p_user_id,
    'command_tent_removed',
    'Removed from Command Tent',
    public.friend_rsi_label(v_me) || ' removed you from their Command Tent.',
    jsonb_build_object('team_id', v_team)
  );
END;
$$;
