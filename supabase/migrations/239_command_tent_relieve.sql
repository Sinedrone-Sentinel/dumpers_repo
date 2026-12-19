-- 239: Relieving a leader is a leadership power, and only down your own chain.
-- command_tent_relieve: the Commander relieves any platoon or squad leader; a platoon leader
-- relieves a squad leader in their own platoon, including the Commander when they lead one
-- there. Squad leaders and members cannot relieve anyone. The relieved person stays where they
-- are (a squad leader stays in the squad as a member) and the post is left open.
-- command_tent_relinquish is replaced so a hand-over only reaches people under you: a platoon
-- leader picks someone in their platoon (a squad leader keeps their squad), a squad leader picks
-- someone in their squad. Before, the person picked could be anyone, and lost their own post.
-- Apply after 238.

CREATE OR REPLACE FUNCTION public.command_tent_relieve(p_kind text, p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander boolean;
  v_leader uuid;
  v_unit text;
  pl public.command_tent_platoons%ROWTYPE;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  PERFORM 1 FROM public.command_tent_teams WHERE id = v_team FOR UPDATE;
  v_commander := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me);

  IF p_kind = 'platoon' THEN
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = p_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Platoon not found';
    END IF;
    IF NOT v_commander THEN
      RAISE EXCEPTION 'Only the Commander can relieve a platoon leader';
    END IF;
    v_leader := pl.leader_id;
    v_unit := pl.name;
    IF v_leader IS NULL OR v_leader = v_me THEN
      RAISE EXCEPTION 'There is no one to relieve';
    END IF;
    UPDATE public.command_tent_platoons SET leader_id = NULL WHERE id = pl.id;
  ELSIF p_kind = 'squad' THEN
    SELECT * INTO sq FROM public.command_tent_squads WHERE id = p_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Squad not found';
    END IF;
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = sq.platoon_id;
    IF NOT (v_commander OR pl.leader_id = v_me) THEN
      RAISE EXCEPTION 'Only the Commander or this platoon''s leader can relieve a squad leader';
    END IF;
    v_leader := sq.leader_id;
    v_unit := sq.name;
    IF v_leader IS NULL OR v_leader = v_me THEN
      RAISE EXCEPTION 'There is no one to relieve';
    END IF;
    UPDATE public.command_tent_squads SET leader_id = NULL WHERE id = sq.id;
  ELSE
    RAISE EXCEPTION 'Unknown unit';
  END IF;

  PERFORM public.create_user_notification(
    v_leader, 'command_tent_relieved', 'Relieved of ' || v_unit,
    public.friend_rsi_label(v_me) || ' relieved you as leader of ' || v_unit || '.',
    jsonb_build_object('team_id', v_team)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_relieve(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_relieve(text, uuid) TO authenticated;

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
  t public.command_tent_members%ROWTYPE;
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
  SELECT * INTO t FROM public.command_tent_members WHERE user_id = p_to_user AND team_id = v_team;
  IF NOT FOUND THEN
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

  SELECT * INTO pl FROM public.command_tent_platoons WHERE team_id = v_team AND leader_id = v_me;
  IF FOUND THEN
    IF t.platoon_id IS DISTINCT FROM pl.id THEN
      RAISE EXCEPTION 'Pick someone in your platoon';
    END IF;
    -- A squad leader who takes the platoon keeps their squad (held through its leader_id).
    UPDATE public.command_tent_members SET platoon_id = pl.id, squad_id = NULL WHERE user_id = p_to_user;
    UPDATE public.command_tent_platoons SET leader_id = p_to_user WHERE id = pl.id;
    IF own_sq.id IS NOT NULL THEN
      UPDATE public.command_tent_members SET platoon_id = own_sq.platoon_id, squad_id = own_sq.id WHERE user_id = v_me;
    END IF;
    RETURN;
  END IF;

  SELECT * INTO sq FROM public.command_tent_squads WHERE team_id = v_team AND leader_id = v_me;
  IF FOUND THEN
    IF t.squad_id IS DISTINCT FROM sq.id THEN
      RAISE EXCEPTION 'Pick someone in your squad';
    END IF;
    UPDATE public.command_tent_squads SET leader_id = p_to_user WHERE id = sq.id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'You do not hold a post';
END;
$$;
