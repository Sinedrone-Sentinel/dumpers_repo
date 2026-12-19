-- 238: The Commander can also lead a platoon (and a squad, from 235), and can leave.
--   command_tent_lead_platoon: the Commander leads one platoon on top of command; null steps down.
--   command_tent_leave: a Commander who leaves hands command to the next in line: the leader of
--     the first platoon, else the first squad leader, else whoever joined first. They keep the
--     posts they already hold. A Commander alone in the team disbands it.
--   command_tent_relinquish: handing over command keeps both people's other posts.
-- Apply after 237.

CREATE OR REPLACE FUNCTION public.command_tent_lead_platoon(p_platoon_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me FOR UPDATE;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander can lead a platoon alongside command';
  END IF;

  IF p_platoon_id IS NULL THEN
    UPDATE public.command_tent_platoons SET leader_id = NULL WHERE team_id = v_team AND leader_id = v_me;
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE id = p_platoon_id AND team_id = v_team) THEN
    RAISE EXCEPTION 'Platoon not found';
  END IF;

  -- The platoon's previous leader stays in it, unassigned.
  UPDATE public.command_tent_platoons SET leader_id = NULL WHERE team_id = v_team AND leader_id = v_me AND id <> p_platoon_id;
  UPDATE public.command_tent_platoons SET leader_id = v_me WHERE id = p_platoon_id;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_lead_platoon(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_lead_platoon(uuid) TO authenticated;

-- Where a former Commander's row sits: in the platoon they lead, else at the top.
-- The Commander's own row always stays at the top; their platoon and squad are held through
-- leader_id, so they never show up as unassigned inside a unit.
CREATE OR REPLACE FUNCTION public.command_tent_place_leader(p_team uuid, p_uid uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.command_tent_members
  SET platoon_id = (SELECT p.id FROM public.command_tent_platoons p WHERE p.team_id = p_team AND p.leader_id = p_uid LIMIT 1),
      squad_id = NULL
  WHERE user_id = p_uid;
$$;

REVOKE ALL ON FUNCTION public.command_tent_place_leader(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_leave()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_team uuid := public.command_tent_team_of(auth.uid());
  v_next uuid;
  v_open uuid[];
BEGIN
  IF v_me IS NULL OR v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;

  PERFORM 1 FROM public.command_tent_teams WHERE id = v_team FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me) THEN
    SELECT p.leader_id INTO v_next
    FROM public.command_tent_platoons p
    WHERE p.team_id = v_team AND p.leader_id IS NOT NULL AND p.leader_id <> v_me
    ORDER BY p.sort_order, p.created_at
    LIMIT 1;

    IF v_next IS NULL THEN
      SELECT s.leader_id INTO v_next
      FROM public.command_tent_squads s
      JOIN public.command_tent_platoons p ON p.id = s.platoon_id
      WHERE s.team_id = v_team AND s.leader_id IS NOT NULL AND s.leader_id <> v_me
      ORDER BY p.sort_order, p.created_at, s.sort_order, s.created_at
      LIMIT 1;
    END IF;

    IF v_next IS NULL THEN
      SELECT m.user_id INTO v_next
      FROM public.command_tent_members m
      WHERE m.team_id = v_team AND m.user_id <> v_me
      ORDER BY m.joined_at, m.user_id
      LIMIT 1;
    END IF;

    IF v_next IS NULL THEN
      SELECT array_agg(id) INTO v_open FROM public.command_tent_invites WHERE team_id = v_team AND status = 'pending';
      IF v_open IS NOT NULL THEN
        PERFORM public.command_tent_clear_invite_notifications(v_open);
      END IF;
      DELETE FROM public.command_tent_teams WHERE id = v_team;
      RETURN;
    END IF;

    UPDATE public.command_tent_teams SET commander_id = v_next WHERE id = v_team;
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = v_next;
    PERFORM public.create_user_notification(
      v_next, 'command_tent_promoted', 'You are the Commander',
      public.friend_rsi_label(v_me) || ' left. You now command the Command Tent.',
      jsonb_build_object('team_id', v_team)
    );
  END IF;

  PERFORM public.command_tent_vacate(v_team, v_me);
  DELETE FROM public.command_tent_members WHERE user_id = v_me;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_relinquish(p_to_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander_id uuid;
  pl public.command_tent_platoons%ROWTYPE;
  sq public.command_tent_squads%ROWTYPE;
  own_sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF p_to_user IS NULL OR p_to_user = v_me THEN
    RAISE EXCEPTION 'Pick someone else in your team';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = p_to_user AND team_id = v_team) THEN
    RAISE EXCEPTION 'That person is not in your team';
  END IF;
  IF NOT public.command_tent_can_use(p_to_user) THEN
    RAISE EXCEPTION 'Only a verified officer can hold a post';
  END IF;
  SELECT commander_id INTO v_commander_id FROM public.command_tent_teams WHERE id = v_team FOR UPDATE;
  SELECT * INTO own_sq FROM public.command_tent_squads WHERE team_id = v_team AND leader_id = v_me;

  IF v_commander_id = v_me THEN
    -- Command changes hands; everyone keeps the platoon and squad posts they hold.
    UPDATE public.command_tent_teams SET commander_id = p_to_user WHERE id = v_team;
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = p_to_user;
    IF EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE team_id = v_team AND leader_id = v_me) THEN
      PERFORM public.command_tent_place_leader(v_team, v_me);
    ELSIF own_sq.id IS NOT NULL THEN
      UPDATE public.command_tent_members SET platoon_id = own_sq.platoon_id, squad_id = own_sq.id WHERE user_id = v_me;
    ELSE
      UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = v_me;
    END IF;
    RETURN;
  END IF;
  IF p_to_user = v_commander_id THEN
    RAISE EXCEPTION 'The Commander cannot take a lower post';
  END IF;

  SELECT * INTO pl FROM public.command_tent_platoons WHERE team_id = v_team AND leader_id = v_me;
  IF FOUND THEN
    PERFORM public.command_tent_clear_posts(v_team, p_to_user);
    UPDATE public.command_tent_members SET platoon_id = pl.id, squad_id = NULL WHERE user_id = p_to_user;
    UPDATE public.command_tent_platoons SET leader_id = p_to_user WHERE id = pl.id;
    IF own_sq.id IS NOT NULL THEN
      UPDATE public.command_tent_members SET platoon_id = own_sq.platoon_id, squad_id = own_sq.id WHERE user_id = v_me;
    END IF;
    RETURN;
  END IF;

  SELECT * INTO sq FROM public.command_tent_squads WHERE team_id = v_team AND leader_id = v_me;
  IF FOUND THEN
    PERFORM public.command_tent_clear_posts(v_team, p_to_user);
    UPDATE public.command_tent_members SET platoon_id = sq.platoon_id, squad_id = sq.id WHERE user_id = p_to_user;
    UPDATE public.command_tent_squads SET leader_id = p_to_user WHERE id = sq.id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'You do not hold a post';
END;
$$;
