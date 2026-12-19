-- 235: The Commander and platoon leaders can also lead a squad.
-- The Commander may lead any squad; a platoon leader a squad in their own platoon. They keep
-- their main post. A squad leader they replace stays in the squad as a member.
-- Their member row is not moved, so the squad is a second post on top of the first.
-- Relinquishing the main post leaves them in the squad they still lead.
-- Also: platoon and squad leaders can step down with no one to hand the post to.
-- Apply after 234.

CREATE OR REPLACE FUNCTION public.command_tent_lead_squad(p_squad_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander boolean;
  v_platoon_lead uuid;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  v_commander := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me);
  SELECT id INTO v_platoon_lead FROM public.command_tent_platoons WHERE team_id = v_team AND leader_id = v_me;
  IF NOT v_commander AND v_platoon_lead IS NULL THEN
    RAISE EXCEPTION 'Only the Commander or a platoon leader can lead a squad alongside their post';
  END IF;

  IF p_squad_id IS NULL THEN
    UPDATE public.command_tent_squads SET leader_id = NULL WHERE team_id = v_team AND leader_id = v_me;
    RETURN;
  END IF;

  SELECT * INTO sq FROM public.command_tent_squads WHERE id = p_squad_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Squad not found';
  END IF;
  IF NOT v_commander AND sq.platoon_id IS DISTINCT FROM v_platoon_lead THEN
    RAISE EXCEPTION 'You can only lead a squad in your own platoon';
  END IF;

  UPDATE public.command_tent_squads SET leader_id = NULL WHERE team_id = v_team AND leader_id = v_me AND id <> sq.id;
  UPDATE public.command_tent_squads SET leader_id = v_me WHERE id = sq.id;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_lead_squad(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_lead_squad(uuid) TO authenticated;

-- Step down: a platoon or squad leader gives up their post without handing it to anyone.
-- They stay where they are (in the platoon, or in the squad as a member). The Commander
-- hands over command or disbands instead.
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
  PERFORM public.command_tent_clear_posts(v_team, v_me);
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_step_down() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_step_down() TO authenticated;

-- Relinquish: a Commander or platoon leader who also leads a squad keeps that squad and
-- moves into it once the main post is handed over.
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
    PERFORM public.command_tent_clear_posts(v_team, p_to_user);
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = p_to_user;
    UPDATE public.command_tent_teams SET commander_id = p_to_user WHERE id = v_team;
    IF own_sq.id IS NOT NULL THEN
      UPDATE public.command_tent_members SET platoon_id = own_sq.platoon_id, squad_id = own_sq.id WHERE user_id = v_me;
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
