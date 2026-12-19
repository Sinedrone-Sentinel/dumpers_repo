-- 234: Command Tent teams (step 2).
-- Take command, invites, platoons and squads, leaders, assign, discharge, remove, leave,
-- relinquish, disband, and the super-admin team size limit.
-- Reads: members of a team select that team's rows (and invitees their invites).
-- Writes: SECURITY DEFINER functions only. Every one checks command_tent_can_use and the
-- caller's place in the chain. Telemetry visibility is unchanged (friends, from 233).
-- Apply after 233.

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.command_tent_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  max_team_members integer NOT NULL DEFAULT 20 CHECK (max_team_members >= 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.command_tent_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.command_tent_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commander_id uuid NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.command_tent_platoons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.command_tent_teams (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  leader_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS command_tent_platoons_team_idx ON public.command_tent_platoons (team_id, sort_order);

CREATE TABLE IF NOT EXISTS public.command_tent_squads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.command_tent_teams (id) ON DELETE CASCADE,
  platoon_id uuid NOT NULL REFERENCES public.command_tent_platoons (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  leader_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS command_tent_squads_platoon_idx ON public.command_tent_squads (platoon_id, sort_order);
CREATE INDEX IF NOT EXISTS command_tent_squads_team_idx ON public.command_tent_squads (team_id);

-- One team per person: user_id is the primary key. The commander has a row too.
CREATE TABLE IF NOT EXISTS public.command_tent_members (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.command_tent_teams (id) ON DELETE CASCADE,
  platoon_id uuid REFERENCES public.command_tent_platoons (id) ON DELETE SET NULL,
  squad_id uuid REFERENCES public.command_tent_squads (id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS command_tent_members_team_idx ON public.command_tent_members (team_id);

CREATE TABLE IF NOT EXISTS public.command_tent_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.command_tent_teams (id) ON DELETE CASCADE,
  invitee_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  invited_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS command_tent_invites_pending_uidx
  ON public.command_tent_invites (team_id, invitee_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS command_tent_invites_invitee_idx ON public.command_tent_invites (invitee_id, status);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_team_of(p_uid uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.team_id FROM public.command_tent_members m WHERE m.user_id = p_uid;
$$;
REVOKE ALL ON FUNCTION public.command_tent_team_of(uuid) FROM PUBLIC, anon, authenticated;

-- For RLS policies: the caller's own team only.
CREATE OR REPLACE FUNCTION public.command_tent_my_team()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.command_tent_team_of(auth.uid());
$$;
REVOKE ALL ON FUNCTION public.command_tent_my_team() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_my_team() TO authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_require_user()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
BEGIN
  IF v_me IS NULL OR NOT public.command_tent_can_use(v_me) THEN
    RAISE EXCEPTION 'Command Tent is only open to verified officers right now' USING ERRCODE = '42501';
  END IF;
  RETURN v_me;
END;
$$;
REVOKE ALL ON FUNCTION public.command_tent_require_user() FROM PUBLIC, anon, authenticated;

-- A person holds at most one post. Clear every post this member leads in the team.
CREATE OR REPLACE FUNCTION public.command_tent_clear_posts(p_team uuid, p_uid uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.command_tent_platoons SET leader_id = NULL WHERE team_id = p_team AND leader_id = p_uid;
  UPDATE public.command_tent_squads SET leader_id = NULL WHERE team_id = p_team AND leader_id = p_uid;
$$;
REVOKE ALL ON FUNCTION public.command_tent_clear_posts(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_clear_invite_notifications(p_invite_ids uuid[])
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.user_notifications un
  WHERE un.type = 'command_tent_invite'
    AND un.payload ->> 'invite_id' = ANY (SELECT i::text FROM unnest(p_invite_ids) AS i);
$$;
REVOKE ALL ON FUNCTION public.command_tent_clear_invite_notifications(uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.command_tent_max_members()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT max_team_members FROM public.command_tent_settings WHERE id), 20);
$$;
REVOKE ALL ON FUNCTION public.command_tent_max_members() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RLS: read your own team; no client writes
-- -----------------------------------------------------------------------------
ALTER TABLE public.command_tent_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_platoons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_invites ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.command_tent_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_teams FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_platoons FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_squads FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_members FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_invites FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.command_tent_settings TO authenticated;
GRANT SELECT ON TABLE public.command_tent_teams TO authenticated;
GRANT SELECT ON TABLE public.command_tent_platoons TO authenticated;
GRANT SELECT ON TABLE public.command_tent_squads TO authenticated;
GRANT SELECT ON TABLE public.command_tent_members TO authenticated;
GRANT SELECT ON TABLE public.command_tent_invites TO authenticated;

DROP POLICY IF EXISTS command_tent_settings_select ON public.command_tent_settings;
CREATE POLICY command_tent_settings_select
  ON public.command_tent_settings FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS command_tent_teams_select_own ON public.command_tent_teams;
CREATE POLICY command_tent_teams_select_own
  ON public.command_tent_teams FOR SELECT TO authenticated
  USING (id = public.command_tent_my_team());

DROP POLICY IF EXISTS command_tent_platoons_select_own ON public.command_tent_platoons;
CREATE POLICY command_tent_platoons_select_own
  ON public.command_tent_platoons FOR SELECT TO authenticated
  USING (team_id = public.command_tent_my_team());

DROP POLICY IF EXISTS command_tent_squads_select_own ON public.command_tent_squads;
CREATE POLICY command_tent_squads_select_own
  ON public.command_tent_squads FOR SELECT TO authenticated
  USING (team_id = public.command_tent_my_team());

DROP POLICY IF EXISTS command_tent_members_select_own ON public.command_tent_members;
CREATE POLICY command_tent_members_select_own
  ON public.command_tent_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR team_id = public.command_tent_my_team());

DROP POLICY IF EXISTS command_tent_invites_select_own ON public.command_tent_invites;
CREATE POLICY command_tent_invites_select_own
  ON public.command_tent_invites FOR SELECT TO authenticated
  USING (invitee_id = auth.uid() OR team_id = public.command_tent_my_team());

-- -----------------------------------------------------------------------------
-- Take command
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_take_command()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
  v_open uuid[];
BEGIN
  IF EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = v_me) THEN
    RAISE EXCEPTION 'You are already in a Command Tent';
  END IF;

  INSERT INTO public.command_tent_teams (commander_id) VALUES (v_me) RETURNING id INTO v_team;
  INSERT INTO public.command_tent_members (user_id, team_id) VALUES (v_me, v_team);

  SELECT array_agg(id) INTO v_open
  FROM public.command_tent_invites WHERE invitee_id = v_me AND status = 'pending';
  IF v_open IS NOT NULL THEN
    UPDATE public.command_tent_invites SET status = 'cancelled', responded_at = now() WHERE id = ANY (v_open);
    PERFORM public.command_tent_clear_invite_notifications(v_open);
  END IF;

  RETURN v_team;
END;
$$;

-- -----------------------------------------------------------------------------
-- Invites
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_invite(p_user_id uuid DEFAULT NULL, p_rsi_handle text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
  v_target uuid := p_user_id;
  v_handle text;
  v_invite uuid;
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me FOR UPDATE;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander can invite';
  END IF;

  IF v_target IS NULL THEN
    SELECT p.id INTO v_target
    FROM public.profiles p
    WHERE lower(btrim(p.rsi_handle)) = lower(btrim(COALESCE(p_rsi_handle, '')))
      AND p.rsi_handle_verified IS TRUE
    ORDER BY p.rsi_handle_verified_at DESC NULLS LAST
    LIMIT 1;
    IF v_target IS NULL THEN
      RAISE EXCEPTION 'No verified member has that RSI handle';
    END IF;
  END IF;

  IF v_target = v_me THEN
    RAISE EXCEPTION 'You are already the Commander';
  END IF;
  v_handle := public.friend_rsi_label(v_target);
  IF NOT public.command_tent_can_use(v_target) THEN
    RAISE EXCEPTION '% cannot use Command Tent yet. It is open to verified officers only.', v_handle;
  END IF;
  IF EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = v_target) THEN
    RAISE EXCEPTION '% is already in a Command Tent', v_handle;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.command_tent_invites
    WHERE team_id = v_team AND invitee_id = v_target AND status = 'pending'
  ) THEN
    RAISE EXCEPTION '% already has an invite from you', v_handle;
  END IF;
  IF (SELECT count(*) FROM public.command_tent_members WHERE team_id = v_team) >= public.command_tent_max_members() THEN
    RAISE EXCEPTION 'Your team is full';
  END IF;

  INSERT INTO public.command_tent_invites (team_id, invitee_id, invited_by)
  VALUES (v_team, v_target, v_me)
  RETURNING id INTO v_invite;

  PERFORM public.create_user_notification(
    v_target,
    'command_tent_invite',
    'Command Tent invite',
    public.friend_rsi_label(v_me) || ' invited you to their Command Tent.',
    jsonb_build_object('invite_id', v_invite, 'team_id', v_team, 'from_user_id', v_me)
  );

  RETURN v_invite;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_respond_invite(p_invite_id uuid, p_accept boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := auth.uid();
  r public.command_tent_invites%ROWTYPE;
  v_commander uuid;
  v_open uuid[];
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO r FROM public.command_tent_invites WHERE id = p_invite_id AND invitee_id = v_me FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite not found';
  END IF;
  PERFORM public.command_tent_clear_invite_notifications(ARRAY[r.id]);
  IF r.status <> 'pending' THEN
    RAISE EXCEPTION 'This invite is no longer open';
  END IF;

  IF NOT p_accept THEN
    UPDATE public.command_tent_invites SET status = 'declined', responded_at = now() WHERE id = r.id;
    RETURN jsonb_build_object('ok', true, 'accepted', false);
  END IF;

  PERFORM public.command_tent_require_user();
  IF EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = v_me) THEN
    RAISE EXCEPTION 'Leave your current Command Tent first';
  END IF;

  SELECT commander_id INTO v_commander FROM public.command_tent_teams WHERE id = r.team_id FOR UPDATE;
  IF v_commander IS NULL THEN
    UPDATE public.command_tent_invites SET status = 'cancelled', responded_at = now() WHERE id = r.id;
    RAISE EXCEPTION 'That Command Tent was disbanded';
  END IF;
  IF (SELECT count(*) FROM public.command_tent_members WHERE team_id = r.team_id) >= public.command_tent_max_members() THEN
    RAISE EXCEPTION 'That team is full';
  END IF;

  INSERT INTO public.command_tent_members (user_id, team_id) VALUES (v_me, r.team_id);
  UPDATE public.command_tent_invites SET status = 'accepted', responded_at = now() WHERE id = r.id;

  SELECT array_agg(id) INTO v_open
  FROM public.command_tent_invites WHERE invitee_id = v_me AND status = 'pending';
  IF v_open IS NOT NULL THEN
    UPDATE public.command_tent_invites SET status = 'cancelled', responded_at = now() WHERE id = ANY (v_open);
    PERFORM public.command_tent_clear_invite_notifications(v_open);
  END IF;

  PERFORM public.create_user_notification(
    v_commander,
    'command_tent_joined',
    'Joined your Command Tent',
    public.friend_rsi_label(v_me) || ' joined your Command Tent.',
    jsonb_build_object('team_id', r.team_id, 'user_id', v_me)
  );

  RETURN jsonb_build_object('ok', true, 'accepted', true, 'team_id', r.team_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_cancel_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
BEGIN
  UPDATE public.command_tent_invites i
  SET status = 'cancelled', responded_at = now()
  FROM public.command_tent_teams t
  WHERE i.id = p_invite_id AND i.status = 'pending' AND t.id = i.team_id AND t.commander_id = v_me;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite not found';
  END IF;
  PERFORM public.command_tent_clear_invite_notifications(ARRAY[p_invite_id]);
END;
$$;

-- -----------------------------------------------------------------------------
-- Units: create, rename, delete
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_upsert_unit(
  p_kind text,
  p_name text,
  p_id uuid DEFAULT NULL,
  p_platoon_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander boolean;
  v_name text := btrim(COALESCE(p_name, ''));
  v_id uuid;
  pl public.command_tent_platoons%ROWTYPE;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF char_length(v_name) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'Names are 1 to 40 characters';
  END IF;
  v_commander := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me);

  IF p_kind = 'platoon' THEN
    IF p_id IS NULL THEN
      IF NOT v_commander THEN
        RAISE EXCEPTION 'Only the Commander can add a platoon';
      END IF;
      IF (SELECT count(*) FROM public.command_tent_platoons WHERE team_id = v_team) >= 10 THEN
        RAISE EXCEPTION 'A team can have up to 10 platoons';
      END IF;
      INSERT INTO public.command_tent_platoons (team_id, name, sort_order)
      VALUES (
        v_team, v_name,
        COALESCE((SELECT max(sort_order) + 1 FROM public.command_tent_platoons WHERE team_id = v_team), 0)
      )
      RETURNING id INTO v_id;
      RETURN v_id;
    END IF;
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = p_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Platoon not found';
    END IF;
    IF NOT (v_commander OR pl.leader_id = v_me) THEN
      RAISE EXCEPTION 'Only the Commander or this platoon''s leader can rename it';
    END IF;
    UPDATE public.command_tent_platoons SET name = v_name WHERE id = pl.id;
    RETURN pl.id;
  ELSIF p_kind = 'squad' THEN
    IF p_id IS NULL THEN
      SELECT * INTO pl FROM public.command_tent_platoons WHERE id = p_platoon_id AND team_id = v_team;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Platoon not found';
      END IF;
      IF NOT (v_commander OR pl.leader_id = v_me) THEN
        RAISE EXCEPTION 'Only the Commander or this platoon''s leader can add a squad';
      END IF;
      IF (SELECT count(*) FROM public.command_tent_squads WHERE platoon_id = pl.id) >= 10 THEN
        RAISE EXCEPTION 'A platoon can have up to 10 squads';
      END IF;
      INSERT INTO public.command_tent_squads (team_id, platoon_id, name, sort_order)
      VALUES (
        v_team, pl.id, v_name,
        COALESCE((SELECT max(sort_order) + 1 FROM public.command_tent_squads WHERE platoon_id = pl.id), 0)
      )
      RETURNING id INTO v_id;
      RETURN v_id;
    END IF;
    SELECT * INTO sq FROM public.command_tent_squads WHERE id = p_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Squad not found';
    END IF;
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = sq.platoon_id;
    IF NOT (v_commander OR pl.leader_id = v_me OR sq.leader_id = v_me) THEN
      RAISE EXCEPTION 'Only the Commander, the platoon leader or this squad''s leader can rename it';
    END IF;
    UPDATE public.command_tent_squads SET name = v_name WHERE id = sq.id;
    RETURN sq.id;
  END IF;

  RAISE EXCEPTION 'Unknown unit';
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_delete_unit(p_kind text, p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander boolean;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  v_commander := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me);

  IF p_kind = 'platoon' THEN
    IF NOT v_commander THEN
      RAISE EXCEPTION 'Only the Commander can delete a platoon';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.command_tent_platoons WHERE id = p_id AND team_id = v_team) THEN
      RAISE EXCEPTION 'Platoon not found';
    END IF;
    -- Everyone in it moves up one level, unassigned under the Commander.
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE team_id = v_team AND platoon_id = p_id;
    DELETE FROM public.command_tent_platoons WHERE id = p_id;
    RETURN;
  ELSIF p_kind = 'squad' THEN
    SELECT * INTO sq FROM public.command_tent_squads WHERE id = p_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Squad not found';
    END IF;
    IF NOT (v_commander OR EXISTS (
      SELECT 1 FROM public.command_tent_platoons WHERE id = sq.platoon_id AND leader_id = v_me
    )) THEN
      RAISE EXCEPTION 'Only the Commander or the platoon leader can delete a squad';
    END IF;
    -- Its people stay in the platoon, unassigned under the platoon leader.
    UPDATE public.command_tent_members SET squad_id = NULL WHERE team_id = v_team AND squad_id = sq.id;
    DELETE FROM public.command_tent_squads WHERE id = sq.id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Unknown unit';
END;
$$;

-- -----------------------------------------------------------------------------
-- Assign: platoon_leader, squad_leader, squad_member, platoon_member (unassigned in a
-- platoon), unassigned (team level, Commander only)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_assign(p_user_id uuid, p_role text, p_unit_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander_id uuid;
  v_commander boolean;
  t public.command_tent_members%ROWTYPE;
  pl public.command_tent_platoons%ROWTYPE;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT commander_id INTO v_commander_id FROM public.command_tent_teams WHERE id = v_team FOR UPDATE;
  v_commander := v_commander_id = v_me;

  SELECT * INTO t FROM public.command_tent_members WHERE user_id = p_user_id AND team_id = v_team;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That person is not in your team';
  END IF;
  IF p_user_id = v_commander_id THEN
    RAISE EXCEPTION 'The Commander cannot be moved';
  END IF;
  IF p_user_id = v_me AND NOT v_commander THEN
    RAISE EXCEPTION 'Use Relinquish to hand over your post';
  END IF;

  IF p_role = 'platoon_leader' THEN
    IF NOT v_commander THEN
      RAISE EXCEPTION 'Only the Commander can choose platoon leaders';
    END IF;
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = p_unit_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Platoon not found';
    END IF;
    PERFORM public.command_tent_clear_posts(v_team, p_user_id);
    UPDATE public.command_tent_members SET platoon_id = pl.id, squad_id = NULL WHERE user_id = p_user_id;
    UPDATE public.command_tent_platoons SET leader_id = p_user_id WHERE id = pl.id;
    RETURN;
  END IF;

  IF p_role IN ('squad_leader', 'squad_member') THEN
    SELECT * INTO sq FROM public.command_tent_squads WHERE id = p_unit_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Squad not found';
    END IF;
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = sq.platoon_id;
  ELSIF p_role = 'platoon_member' THEN
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = p_unit_id AND team_id = v_team;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Platoon not found';
    END IF;
  ELSIF p_role = 'unassigned' THEN
    IF NOT v_commander THEN
      RAISE EXCEPTION 'Only the Commander can move someone out of a platoon this way';
    END IF;
    PERFORM public.command_tent_clear_posts(v_team, p_user_id);
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = p_user_id;
    RETURN;
  ELSE
    RAISE EXCEPTION 'Unknown assignment';
  END IF;

  -- Squad and platoon moves: the Commander, or that platoon's leader for people already in it.
  IF NOT v_commander THEN
    IF pl.leader_id IS DISTINCT FROM v_me THEN
      RAISE EXCEPTION 'Only the Commander or this platoon''s leader can assign here';
    END IF;
    IF t.platoon_id IS DISTINCT FROM pl.id THEN
      RAISE EXCEPTION 'You can only assign people already in your platoon';
    END IF;
  END IF;

  PERFORM public.command_tent_clear_posts(v_team, p_user_id);
  IF p_role = 'platoon_member' THEN
    UPDATE public.command_tent_members SET platoon_id = pl.id, squad_id = NULL WHERE user_id = p_user_id;
  ELSE
    UPDATE public.command_tent_members SET platoon_id = pl.id, squad_id = sq.id WHERE user_id = p_user_id;
    IF p_role = 'squad_leader' THEN
      UPDATE public.command_tent_squads SET leader_id = p_user_id WHERE id = sq.id;
    END IF;
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- Discharge: up one level, unassigned
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_discharge(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander boolean;
  t public.command_tent_members%ROWTYPE;
  pl public.command_tent_platoons%ROWTYPE;
  sq public.command_tent_squads%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF p_user_id = v_me THEN
    RAISE EXCEPTION 'Use Relinquish or Leave for yourself';
  END IF;
  v_commander := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me);
  SELECT * INTO t FROM public.command_tent_members WHERE user_id = p_user_id AND team_id = v_team;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'That person is not in your team';
  END IF;

  IF t.squad_id IS NOT NULL THEN
    SELECT * INTO sq FROM public.command_tent_squads WHERE id = t.squad_id;
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = sq.platoon_id;
    IF sq.leader_id = p_user_id THEN
      IF NOT (v_commander OR pl.leader_id = v_me) THEN
        RAISE EXCEPTION 'Only the Commander or the platoon leader can discharge a squad leader';
      END IF;
    ELSIF NOT (v_commander OR pl.leader_id = v_me OR sq.leader_id = v_me) THEN
      RAISE EXCEPTION 'Only this squad''s leaders can discharge its members';
    END IF;
    UPDATE public.command_tent_squads SET leader_id = NULL WHERE id = sq.id AND leader_id = p_user_id;
    UPDATE public.command_tent_members SET squad_id = NULL WHERE user_id = p_user_id;
    RETURN;
  END IF;

  IF t.platoon_id IS NOT NULL THEN
    SELECT * INTO pl FROM public.command_tent_platoons WHERE id = t.platoon_id;
    IF pl.leader_id = p_user_id THEN
      IF NOT v_commander THEN
        RAISE EXCEPTION 'Only the Commander can discharge a platoon leader';
      END IF;
    ELSIF NOT (v_commander OR pl.leader_id = v_me) THEN
      RAISE EXCEPTION 'Only the Commander or this platoon''s leader can discharge here';
    END IF;
    PERFORM public.command_tent_clear_posts(v_team, p_user_id);
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = p_user_id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'They are already unassigned';
END;
$$;

-- -----------------------------------------------------------------------------
-- Remove, leave, relinquish, disband
-- -----------------------------------------------------------------------------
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
  PERFORM public.command_tent_clear_posts(v_team, p_user_id);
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
  PERFORM public.command_tent_clear_posts(v_team, v_me);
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

  IF v_commander_id = v_me THEN
    PERFORM public.command_tent_clear_posts(v_team, p_to_user);
    UPDATE public.command_tent_members SET platoon_id = NULL, squad_id = NULL WHERE user_id = p_to_user;
    UPDATE public.command_tent_teams SET commander_id = p_to_user WHERE id = v_team;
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

CREATE OR REPLACE FUNCTION public.command_tent_disband()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
  v_open uuid[];
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander can disband the team';
  END IF;
  SELECT array_agg(id) INTO v_open FROM public.command_tent_invites WHERE team_id = v_team AND status = 'pending';
  IF v_open IS NOT NULL THEN
    PERFORM public.command_tent_clear_invite_notifications(v_open);
  END IF;
  DELETE FROM public.command_tent_teams WHERE id = v_team;
END;
$$;

-- -----------------------------------------------------------------------------
-- Team size limit (super-admin, Site admin > Command Tent)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_command_tent_max_members(p_max integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF p_max IS NULL OR p_max < 1 OR p_max > 200 THEN
    RAISE EXCEPTION 'Team size must be between 1 and 200';
  END IF;
  -- Lowering it never removes anyone; it only blocks new joins until a team is under it.
  UPDATE public.command_tent_settings SET max_team_members = p_max, updated_at = now() WHERE id;
  RETURN p_max;
END;
$$;

-- -----------------------------------------------------------------------------
-- Read: the caller's team and their open invites in one call
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_command_tent_team()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_commander uuid;
BEGIN
  SELECT commander_id INTO v_commander FROM public.command_tent_teams WHERE id = v_team;

  RETURN jsonb_build_object(
    'max_members', public.command_tent_max_members(),
    'invites_to_me', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id,
        'team_id', i.team_id,
        'from_handle', public.friend_rsi_label(i.invited_by),
        'created_at', i.created_at
      ) ORDER BY i.created_at DESC)
      FROM public.command_tent_invites i
      WHERE i.invitee_id = v_me AND i.status = 'pending'
    ), '[]'::jsonb),
    'team', CASE WHEN v_team IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_team,
      'commander_id', v_commander,
      'platoons', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'leader_id', p.leader_id) ORDER BY p.sort_order, p.created_at)
        FROM public.command_tent_platoons p WHERE p.team_id = v_team
      ), '[]'::jsonb),
      'squads', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', s.id, 'platoon_id', s.platoon_id, 'name', s.name, 'leader_id', s.leader_id) ORDER BY s.sort_order, s.created_at)
        FROM public.command_tent_squads s WHERE s.team_id = v_team
      ), '[]'::jsonb),
      'members', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'user_id', m.user_id,
          'handle', public.friend_rsi_label(m.user_id),
          'platoon_id', m.platoon_id,
          'squad_id', m.squad_id,
          'joined_at', m.joined_at
        ) ORDER BY m.joined_at)
        FROM public.command_tent_members m WHERE m.team_id = v_team
      ), '[]'::jsonb),
      'invites', CASE WHEN v_commander = v_me THEN COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', i.id,
          'invitee_id', i.invitee_id,
          'handle', public.friend_rsi_label(i.invitee_id),
          'created_at', i.created_at
        ) ORDER BY i.created_at)
        FROM public.command_tent_invites i WHERE i.team_id = v_team AND i.status = 'pending'
      ), '[]'::jsonb) ELSE '[]'::jsonb END
    ) END
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
DO $command_tent_grants$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'command_tent_take_command()',
    'command_tent_invite(uuid, text)',
    'command_tent_respond_invite(uuid, boolean)',
    'command_tent_cancel_invite(uuid)',
    'command_tent_upsert_unit(text, text, uuid, uuid)',
    'command_tent_delete_unit(text, uuid)',
    'command_tent_assign(uuid, text, uuid)',
    'command_tent_discharge(uuid)',
    'command_tent_remove_member(uuid)',
    'command_tent_leave()',
    'command_tent_relinquish(uuid)',
    'command_tent_disband()',
    'admin_set_command_tent_max_members(integer)',
    'get_command_tent_team()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END
$command_tent_grants$;

-- -----------------------------------------------------------------------------
-- Realtime: the page reloads the team when any of these change
-- -----------------------------------------------------------------------------
DO $command_tent_teams_rt$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'command_tent_teams', 'command_tent_platoons', 'command_tent_squads',
    'command_tent_members', 'command_tent_invites'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END
$command_tent_teams_rt$;
