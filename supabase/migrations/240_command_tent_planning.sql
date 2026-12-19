-- 240: Command Tent planning. A team's plan follows the chain of command:
--   main mission directive (Commander) > directives, each for a platoon (Commander)
--   > sub-directives, each for a squad (that platoon's leader) > tasks (that squad's leader).
-- Tasks are a role checked against the assignee's telemetry, or free text someone ticks off.
-- Everything starts as a draft seen only by its owner and those above; publishing shows it
-- to the assigned unit and rings their bell. Completion rolls up from tasks to the mission.
-- Templates keep a plan's structure (no people, units, publish state or completion).
-- Members only read these tables; every write goes through the functions below.
-- Apply after 239.

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.command_tent_role_catalog (
  key text PRIMARY KEY,
  label text NOT NULL,
  match_field text NOT NULL CHECK (match_field IN ('crew_role', 'operator_mode', 'locomotion', 'quantum')),
  match_value text NOT NULL,
  sort_order int NOT NULL DEFAULT 0
);

INSERT INTO public.command_tent_role_catalog (key, label, match_field, match_value, sort_order) VALUES
  ('pilot', 'Pilot', 'crew_role', 'pilot', 0),
  ('gunner', 'Gunner (manned turret)', 'crew_role', 'gunner', 1),
  ('crew', 'Crew station', 'crew_role', 'crew', 2),
  ('flight', 'Flight', 'operator_mode', 'flight', 3),
  ('combat', 'Combat', 'operator_mode', 'combat', 4),
  ('turret', 'Turret', 'operator_mode', 'turret', 5),
  ('missile', 'Missile Operator', 'operator_mode', 'missile', 6),
  ('scanning', 'Scanning', 'operator_mode', 'scanning', 7),
  ('mining', 'Mining', 'operator_mode', 'mining', 8),
  ('quantum_navigation', 'Quantum Navigation', 'operator_mode', 'quantum_navigation', 9),
  ('refuel', 'Refuel', 'operator_mode', 'refuel', 10),
  ('salvage', 'Salvage', 'operator_mode', 'salvage', 11),
  ('on_foot', 'On foot', 'locomotion', 'on_foot', 12),
  ('eva', 'EVA', 'locomotion', 'eva', 13),
  ('quantum_traveling', 'Quantum traveling', 'quantum', 'traveling', 14)
ON CONFLICT (key) DO UPDATE
SET label = EXCLUDED.label,
    match_field = EXCLUDED.match_field,
    match_value = EXCLUDED.match_value,
    sort_order = EXCLUDED.sort_order;

CREATE TABLE IF NOT EXISTS public.command_tent_plan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.command_tent_teams (id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.command_tent_plan_items (id) ON DELETE CASCADE,
  level text NOT NULL CHECK (level IN ('mission', 'directive', 'sub_directive')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  assigned_platoon_id uuid REFERENCES public.command_tent_platoons (id) ON DELETE SET NULL,
  assigned_squad_id uuid REFERENCES public.command_tent_squads (id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  published_at timestamptz,
  completed_at timestamptz,
  completed_manually_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((level = 'mission') = (parent_id IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS command_tent_plan_items_one_mission
  ON public.command_tent_plan_items (team_id) WHERE level = 'mission';
CREATE INDEX IF NOT EXISTS command_tent_plan_items_parent ON public.command_tent_plan_items (parent_id);
CREATE INDEX IF NOT EXISTS command_tent_plan_items_team ON public.command_tent_plan_items (team_id);

CREATE TABLE IF NOT EXISTS public.command_tent_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.command_tent_teams (id) ON DELETE CASCADE,
  plan_item_id uuid NOT NULL REFERENCES public.command_tent_plan_items (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('role', 'manual')),
  role_key text REFERENCES public.command_tent_role_catalog (key),
  text text CHECK (text IS NULL OR char_length(text) BETWEEN 1 AND 200),
  note text CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 200),
  assignee_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  published_at timestamptz,
  in_role_now boolean NOT NULL DEFAULT false,
  in_role_since timestamptz,
  completed_at timestamptz,
  completed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'role' AND role_key IS NOT NULL) OR (kind = 'manual' AND text IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS command_tent_tasks_item ON public.command_tent_tasks (plan_item_id);
CREATE INDEX IF NOT EXISTS command_tent_tasks_assignee ON public.command_tent_tasks (assignee_id) WHERE assignee_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS command_tent_tasks_team ON public.command_tent_tasks (team_id);

CREATE TABLE IF NOT EXISTS public.command_tent_plan_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  structure jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, name)
);

ALTER TABLE public.command_tent_role_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_plan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_tent_plan_templates ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.command_tent_role_catalog FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_plan_items FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_tasks FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.command_tent_plan_templates FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.command_tent_role_catalog TO authenticated;
GRANT SELECT ON TABLE public.command_tent_plan_items TO authenticated;
GRANT SELECT ON TABLE public.command_tent_tasks TO authenticated;
GRANT SELECT ON TABLE public.command_tent_plan_templates TO authenticated;

-- -----------------------------------------------------------------------------
-- Who may edit and see (internal helpers take the viewer; members never call them)
-- -----------------------------------------------------------------------------

-- Mission and directives: the Commander. A sub-directive: the Commander, or the leader of
-- the platoon its directive is published to.
CREATE OR REPLACE FUNCTION public.command_tent_plan_item_editor(p_viewer uuid, p_item uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT t.commander_id = p_viewer OR (
      i.level = 'sub_directive' AND EXISTS (
        SELECT 1
        FROM public.command_tent_plan_items d
        JOIN public.command_tent_platoons pl ON pl.id = d.assigned_platoon_id
        WHERE d.id = i.parent_id AND d.published_at IS NOT NULL AND pl.leader_id = p_viewer
      )
    )
    FROM public.command_tent_plan_items i
    JOIN public.command_tent_teams t ON t.id = i.team_id
    WHERE i.id = p_item
  ), false);
$$;

-- Tasks under a sub-directive: the Commander, the directive's platoon leader, or the leader of
-- the squad the sub-directive is published to.
CREATE OR REPLACE FUNCTION public.command_tent_plan_task_editor(p_viewer uuid, p_sub uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT t.commander_id = p_viewer
      OR EXISTS (
        SELECT 1
        FROM public.command_tent_plan_items d
        JOIN public.command_tent_platoons pl ON pl.id = d.assigned_platoon_id
        WHERE d.id = s.parent_id AND d.published_at IS NOT NULL AND pl.leader_id = p_viewer
      )
      OR (
        s.published_at IS NOT NULL
        AND EXISTS (SELECT 1 FROM public.command_tent_plan_items d WHERE d.id = s.parent_id AND d.published_at IS NOT NULL)
        AND EXISTS (SELECT 1 FROM public.command_tent_squads q WHERE q.id = s.assigned_squad_id AND q.leader_id = p_viewer)
      )
    FROM public.command_tent_plan_items s
    JOIN public.command_tent_teams t ON t.id = s.team_id
    WHERE s.id = p_sub AND s.level = 'sub_directive'
  ), false);
$$;

-- Owners and those above see drafts. Otherwise the item (and its directive) must be published
-- and the viewer must be in the unit it is for. The mission title is shown to the whole team.
CREATE OR REPLACE FUNCTION public.command_tent_plan_item_visible_to(p_viewer uuid, p_item uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  i public.command_tent_plan_items%ROWTYPE;
  d public.command_tent_plan_items%ROWTYPE;
BEGIN
  SELECT * INTO i FROM public.command_tent_plan_items WHERE id = p_item;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF public.command_tent_plan_item_editor(p_viewer, i.id) THEN
    RETURN true;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = p_viewer AND team_id = i.team_id) THEN
    RETURN false;
  END IF;
  IF i.published_at IS NULL THEN
    RETURN false;
  END IF;
  IF i.level = 'mission' THEN
    RETURN true;
  END IF;
  IF i.level = 'directive' THEN
    RETURN EXISTS (
      SELECT 1 FROM public.command_tent_members m WHERE m.user_id = p_viewer AND m.platoon_id = i.assigned_platoon_id
    ) OR EXISTS (
      SELECT 1 FROM public.command_tent_platoons pl WHERE pl.id = i.assigned_platoon_id AND pl.leader_id = p_viewer
    ) OR EXISTS (
      SELECT 1 FROM public.command_tent_squads q WHERE q.platoon_id = i.assigned_platoon_id AND q.leader_id = p_viewer
    );
  END IF;
  SELECT * INTO d FROM public.command_tent_plan_items WHERE id = i.parent_id;
  IF d.published_at IS NULL THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.command_tent_members m WHERE m.user_id = p_viewer AND m.squad_id = i.assigned_squad_id
  ) OR EXISTS (
    SELECT 1 FROM public.command_tent_squads q WHERE q.id = i.assigned_squad_id AND q.leader_id = p_viewer
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_task_visible_to(p_viewer uuid, p_task uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.command_tent_tasks%ROWTYPE;
BEGIN
  SELECT * INTO t FROM public.command_tent_tasks WHERE id = p_task;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF public.command_tent_plan_task_editor(p_viewer, t.plan_item_id) THEN
    RETURN true;
  END IF;
  RETURN t.published_at IS NOT NULL AND public.command_tent_plan_item_visible_to(p_viewer, t.plan_item_id);
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_item_editor(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_plan_task_editor(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_plan_item_visible_to(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_task_visible_to(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Row security wrappers: always the caller, never a viewer the client names.
CREATE OR REPLACE FUNCTION public.command_tent_plan_item_visible(p_item uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.command_tent_me_allowed() AND public.command_tent_plan_item_visible_to(auth.uid(), p_item);
$$;

CREATE OR REPLACE FUNCTION public.command_tent_task_visible(p_task uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.command_tent_me_allowed() AND public.command_tent_task_visible_to(auth.uid(), p_task);
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_item_visible(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.command_tent_task_visible(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_plan_item_visible(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.command_tent_task_visible(uuid) TO authenticated;

DROP POLICY IF EXISTS command_tent_role_catalog_select ON public.command_tent_role_catalog;
CREATE POLICY command_tent_role_catalog_select
  ON public.command_tent_role_catalog FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS command_tent_plan_items_select ON public.command_tent_plan_items;
CREATE POLICY command_tent_plan_items_select
  ON public.command_tent_plan_items FOR SELECT TO authenticated
  USING (public.command_tent_plan_item_visible(id));

DROP POLICY IF EXISTS command_tent_tasks_select ON public.command_tent_tasks;
CREATE POLICY command_tent_tasks_select
  ON public.command_tent_tasks FOR SELECT TO authenticated
  USING (public.command_tent_task_visible(id));

DROP POLICY IF EXISTS command_tent_plan_templates_select_own ON public.command_tent_plan_templates;
CREATE POLICY command_tent_plan_templates_select_own
  ON public.command_tent_plan_templates FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Completion roll-up
-- -----------------------------------------------------------------------------

-- With children, an item is complete once every child is. With none, a manual tick stands
-- (the mission has no manual tick). Adding a child to a ticked item reopens it.
CREATE OR REPLACE FUNCTION public.command_tent_plan_rollup(p_item uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  i public.command_tent_plan_items%ROWTYPE;
  v_total int;
  v_open int;
  v_new timestamptz;
BEGIN
  IF p_item IS NULL THEN
    RETURN;
  END IF;
  SELECT * INTO i FROM public.command_tent_plan_items WHERE id = p_item;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF i.level = 'sub_directive' THEN
    SELECT count(*), count(*) FILTER (WHERE completed_at IS NULL) INTO v_total, v_open
    FROM public.command_tent_tasks WHERE plan_item_id = i.id;
  ELSE
    SELECT count(*), count(*) FILTER (WHERE completed_at IS NULL) INTO v_total, v_open
    FROM public.command_tent_plan_items WHERE parent_id = i.id;
  END IF;

  IF v_total = 0 THEN
    IF i.completed_manually_by IS NOT NULL AND i.level <> 'mission' THEN
      RETURN;
    END IF;
    v_new := NULL;
  ELSIF v_open = 0 THEN
    v_new := coalesce(i.completed_at, now());
  ELSE
    v_new := NULL;
  END IF;

  UPDATE public.command_tent_plan_items
  SET completed_at = v_new, completed_manually_by = NULL
  WHERE id = i.id AND (completed_at IS DISTINCT FROM v_new OR completed_manually_by IS NOT NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_tasks_after_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    PERFORM public.command_tent_plan_rollup(NEW.plan_item_id);
  END IF;
  IF TG_OP <> 'INSERT' AND (TG_OP = 'DELETE' OR OLD.plan_item_id IS DISTINCT FROM NEW.plan_item_id) THEN
    PERFORM public.command_tent_plan_rollup(OLD.plan_item_id);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_plan_items_after_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.command_tent_plan_rollup(OLD.parent_id);
  ELSE
    PERFORM public.command_tent_plan_rollup(NEW.parent_id);
  END IF;
  RETURN NULL;
END;
$$;

-- A sub-directive moved to another squad (or left without one) frees its open tasks.
CREATE OR REPLACE FUNCTION public.command_tent_plan_items_squad_changed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.assigned_squad_id IS DISTINCT FROM OLD.assigned_squad_id THEN
    UPDATE public.command_tent_tasks
    SET assignee_id = NULL, in_role_now = false, in_role_since = NULL
    WHERE plan_item_id = NEW.id AND completed_at IS NULL AND assignee_id IS NOT NULL;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_rollup(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_tasks_after_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_plan_items_after_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_plan_items_squad_changed() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS command_tent_tasks_rollup ON public.command_tent_tasks;
CREATE TRIGGER command_tent_tasks_rollup
  AFTER INSERT OR DELETE OR UPDATE OF completed_at, plan_item_id ON public.command_tent_tasks
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_tasks_after_change();

DROP TRIGGER IF EXISTS command_tent_plan_items_rollup ON public.command_tent_plan_items;
CREATE TRIGGER command_tent_plan_items_rollup
  AFTER INSERT OR DELETE OR UPDATE OF completed_at ON public.command_tent_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_plan_items_after_change();

DROP TRIGGER IF EXISTS command_tent_plan_items_squad ON public.command_tent_plan_items;
CREATE TRIGGER command_tent_plan_items_squad
  AFTER UPDATE OF assigned_squad_id ON public.command_tent_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_plan_items_squad_changed();

-- -----------------------------------------------------------------------------
-- Someone who leaves a squad (or the team) is cleared from its open tasks
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_plan_prune_assignee(p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user IS NULL THEN
    RETURN;
  END IF;
  UPDATE public.command_tent_tasks t
  SET assignee_id = NULL, in_role_now = false, in_role_since = NULL
  FROM public.command_tent_plan_items s
  WHERE t.assignee_id = p_user
    AND t.completed_at IS NULL
    AND s.id = t.plan_item_id
    AND NOT (
      s.assigned_squad_id IS NOT NULL AND (
        EXISTS (
          SELECT 1 FROM public.command_tent_members m
          WHERE m.user_id = p_user AND m.squad_id = s.assigned_squad_id
        )
        OR EXISTS (
          SELECT 1 FROM public.command_tent_squads q
          WHERE q.id = s.assigned_squad_id AND q.leader_id = p_user
        )
      )
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_members_prune_tasks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = OLD.team_id) THEN
    PERFORM public.command_tent_plan_prune_assignee(OLD.user_id);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_squads_prune_tasks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.leader_id IS NOT NULL AND OLD.leader_id IS DISTINCT FROM NEW.leader_id THEN
    PERFORM public.command_tent_plan_prune_assignee(OLD.leader_id);
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_prune_assignee(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_members_prune_tasks() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_squads_prune_tasks() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS command_tent_members_prune_tasks ON public.command_tent_members;
CREATE TRIGGER command_tent_members_prune_tasks
  AFTER DELETE OR UPDATE OF squad_id ON public.command_tent_members
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_members_prune_tasks();

DROP TRIGGER IF EXISTS command_tent_squads_prune_tasks ON public.command_tent_squads;
CREATE TRIGGER command_tent_squads_prune_tasks
  AFTER UPDATE OF leader_id ON public.command_tent_squads
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_squads_prune_tasks();

-- -----------------------------------------------------------------------------
-- Role tasks: checked on every telemetry write against the member's own full frame.
-- Only "in role" and "completed" leave this function; share toggles never block it.
-- -----------------------------------------------------------------------------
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
  SELECT frame INTO v_frame FROM public.command_tent_telemetry WHERE user_id = p_user;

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

CREATE OR REPLACE FUNCTION public.command_tent_telemetry_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.command_tent_refresh_live(coalesce(NEW.user_id, OLD.user_id));
  PERFORM public.command_tent_plan_eval_roles(coalesce(NEW.user_id, OLD.user_id));
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_telemetry_after_write() FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Bell
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_plan_notify(p_team uuid, p_from uuid, p_to uuid, p_title text, p_body text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_to IS NULL OR p_to = p_from THEN
    RETURN;
  END IF;
  PERFORM public.create_user_notification(
    p_to, 'command_tent_order', p_title, p_body, jsonb_build_object('team_id', p_team)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_task_label(p_task uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN t.kind = 'role' THEN c.label ELSE left(t.text, 80) END
  FROM public.command_tent_tasks t
  LEFT JOIN public.command_tent_role_catalog c ON c.key = t.role_key
  WHERE t.id = p_task;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_notify(uuid, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.command_tent_task_label(uuid) FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Plan items
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_upsert_plan_item(
  p_id uuid,
  p_level text,
  p_parent_id uuid,
  p_title text,
  p_unit_id uuid DEFAULT NULL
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
  v_title text := btrim(coalesce(p_title, ''));
  v_id uuid;
  it public.command_tent_plan_items%ROWTYPE;
  par public.command_tent_plan_items%ROWTYPE;
  v_leader uuid;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF char_length(v_title) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Titles are 1 to 120 characters';
  END IF;
  PERFORM 1 FROM public.command_tent_teams WHERE id = v_team FOR UPDATE;
  v_commander := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me);

  IF p_id IS NULL THEN
    IF p_level = 'mission' THEN
      IF NOT v_commander THEN
        RAISE EXCEPTION 'Only the Commander writes the main mission directive';
      END IF;
      IF EXISTS (SELECT 1 FROM public.command_tent_plan_items WHERE team_id = v_team AND level = 'mission') THEN
        RAISE EXCEPTION 'Your team already has a main mission directive';
      END IF;
      INSERT INTO public.command_tent_plan_items (team_id, level, title, created_by)
      VALUES (v_team, 'mission', v_title, v_me)
      RETURNING id INTO v_id;
      RETURN v_id;
    END IF;

    IF p_level = 'directive' THEN
      IF NOT v_commander THEN
        RAISE EXCEPTION 'Only the Commander adds directives';
      END IF;
      SELECT * INTO par FROM public.command_tent_plan_items
      WHERE id = p_parent_id AND team_id = v_team AND level = 'mission';
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Write the main mission directive first';
      END IF;
      IF (SELECT count(*) FROM public.command_tent_plan_items WHERE parent_id = par.id) >= 20 THEN
        RAISE EXCEPTION 'A mission can have up to 20 directives';
      END IF;
      IF p_unit_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.command_tent_platoons WHERE id = p_unit_id AND team_id = v_team
      ) THEN
        RAISE EXCEPTION 'Platoon not found';
      END IF;
      INSERT INTO public.command_tent_plan_items (team_id, parent_id, level, title, assigned_platoon_id, sort_order, created_by)
      VALUES (
        v_team, par.id, 'directive', v_title, p_unit_id,
        coalesce((SELECT max(sort_order) + 1 FROM public.command_tent_plan_items WHERE parent_id = par.id), 0),
        v_me
      )
      RETURNING id INTO v_id;
      RETURN v_id;
    END IF;

    IF p_level = 'sub_directive' THEN
      SELECT * INTO par FROM public.command_tent_plan_items
      WHERE id = p_parent_id AND team_id = v_team AND level = 'directive';
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Directive not found';
      END IF;
      IF NOT (
        v_commander OR (
          par.published_at IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.command_tent_platoons WHERE id = par.assigned_platoon_id AND leader_id = v_me
          )
        )
      ) THEN
        RAISE EXCEPTION 'Only the Commander or this directive''s platoon leader can add sub-directives';
      END IF;
      IF (SELECT count(*) FROM public.command_tent_plan_items WHERE parent_id = par.id) >= 20 THEN
        RAISE EXCEPTION 'A directive can have up to 20 sub-directives';
      END IF;
      IF p_unit_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.command_tent_squads
        WHERE id = p_unit_id AND team_id = v_team AND platoon_id = par.assigned_platoon_id
      ) THEN
        RAISE EXCEPTION 'Pick a squad in this directive''s platoon';
      END IF;
      INSERT INTO public.command_tent_plan_items (team_id, parent_id, level, title, assigned_squad_id, sort_order, created_by)
      VALUES (
        v_team, par.id, 'sub_directive', v_title, p_unit_id,
        coalesce((SELECT max(sort_order) + 1 FROM public.command_tent_plan_items WHERE parent_id = par.id), 0),
        v_me
      )
      RETURNING id INTO v_id;
      RETURN v_id;
    END IF;

    RAISE EXCEPTION 'Unknown plan level';
  END IF;

  SELECT * INTO it FROM public.command_tent_plan_items WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan item not found';
  END IF;
  IF NOT public.command_tent_plan_item_editor(v_me, it.id) THEN
    RAISE EXCEPTION 'You cannot edit this';
  END IF;

  IF it.level = 'mission' THEN
    UPDATE public.command_tent_plan_items SET title = v_title WHERE id = it.id;
  ELSIF it.level = 'directive' THEN
    IF p_unit_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.command_tent_platoons WHERE id = p_unit_id AND team_id = v_team
    ) THEN
      RAISE EXCEPTION 'Platoon not found';
    END IF;
    UPDATE public.command_tent_plan_items SET title = v_title, assigned_platoon_id = p_unit_id WHERE id = it.id;
    IF p_unit_id IS DISTINCT FROM it.assigned_platoon_id THEN
      -- Its sub-directives' squads belonged to the old platoon.
      UPDATE public.command_tent_plan_items s
      SET assigned_squad_id = NULL
      WHERE s.parent_id = it.id
        AND s.assigned_squad_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM public.command_tent_squads q
          WHERE q.id = s.assigned_squad_id AND q.platoon_id IS NOT DISTINCT FROM p_unit_id
        );
      IF it.published_at IS NOT NULL THEN
        SELECT leader_id INTO v_leader FROM public.command_tent_platoons WHERE id = p_unit_id;
        PERFORM public.command_tent_plan_notify(
          v_team, v_me, v_leader, 'New directive',
          public.friend_rsi_label(v_me) || ' gave your platoon a directive: ' || v_title
        );
      END IF;
    END IF;
  ELSE
    SELECT * INTO par FROM public.command_tent_plan_items WHERE id = it.parent_id;
    IF p_unit_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.command_tent_squads
      WHERE id = p_unit_id AND team_id = v_team AND platoon_id = par.assigned_platoon_id
    ) THEN
      RAISE EXCEPTION 'Pick a squad in this directive''s platoon';
    END IF;
    UPDATE public.command_tent_plan_items SET title = v_title, assigned_squad_id = p_unit_id WHERE id = it.id;
    IF p_unit_id IS DISTINCT FROM it.assigned_squad_id AND it.published_at IS NOT NULL THEN
      SELECT leader_id INTO v_leader FROM public.command_tent_squads WHERE id = p_unit_id;
      PERFORM public.command_tent_plan_notify(
        v_team, v_me, v_leader, 'New sub-directive',
        public.friend_rsi_label(v_me) || ' gave your squad a sub-directive: ' || v_title
      );
    END IF;
  END IF;
  RETURN it.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_delete_plan_item(p_id uuid)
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
  IF NOT EXISTS (SELECT 1 FROM public.command_tent_plan_items WHERE id = p_id AND team_id = v_team) THEN
    RAISE EXCEPTION 'Plan item not found';
  END IF;
  IF NOT public.command_tent_plan_item_editor(v_me, p_id) THEN
    RAISE EXCEPTION 'You cannot remove this';
  END IF;
  DELETE FROM public.command_tent_plan_items WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_set_plan_item_published(p_id uuid, p_published boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  it public.command_tent_plan_items%ROWTYPE;
  v_leader uuid;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT * INTO it FROM public.command_tent_plan_items WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan item not found';
  END IF;
  IF NOT public.command_tent_plan_item_editor(v_me, it.id) THEN
    RAISE EXCEPTION 'You cannot publish this';
  END IF;

  UPDATE public.command_tent_plan_items
  SET published_at = CASE WHEN p_published THEN coalesce(published_at, now()) ELSE NULL END
  WHERE id = it.id;

  IF p_published AND it.published_at IS NULL THEN
    IF it.level = 'directive' THEN
      SELECT leader_id INTO v_leader FROM public.command_tent_platoons WHERE id = it.assigned_platoon_id;
      PERFORM public.command_tent_plan_notify(
        v_team, v_me, v_leader, 'New directive',
        public.friend_rsi_label(v_me) || ' gave your platoon a directive: ' || it.title
      );
    ELSIF it.level = 'sub_directive' THEN
      SELECT leader_id INTO v_leader FROM public.command_tent_squads WHERE id = it.assigned_squad_id;
      PERFORM public.command_tent_plan_notify(
        v_team, v_me, v_leader, 'New sub-directive',
        public.friend_rsi_label(v_me) || ' gave your squad a sub-directive: ' || it.title
      );
    END IF;
  END IF;
END;
$$;

-- Only for an item with nothing under it; anything with children completes on its own.
CREATE OR REPLACE FUNCTION public.command_tent_set_plan_item_done(p_id uuid, p_done boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  it public.command_tent_plan_items%ROWTYPE;
  v_allowed boolean;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT * INTO it FROM public.command_tent_plan_items WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan item not found';
  END IF;
  IF it.level = 'mission' THEN
    RAISE EXCEPTION 'The main mission directive completes when every directive is done';
  END IF;
  IF EXISTS (SELECT 1 FROM public.command_tent_plan_items WHERE parent_id = it.id)
     OR EXISTS (SELECT 1 FROM public.command_tent_tasks WHERE plan_item_id = it.id) THEN
    RAISE EXCEPTION 'This completes on its own when everything under it is done';
  END IF;

  IF it.level = 'directive' THEN
    v_allowed := EXISTS (SELECT 1 FROM public.command_tent_teams WHERE id = v_team AND commander_id = v_me)
      OR (it.published_at IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.command_tent_platoons WHERE id = it.assigned_platoon_id AND leader_id = v_me
      ));
  ELSE
    v_allowed := public.command_tent_plan_task_editor(v_me, it.id);
  END IF;
  IF NOT v_allowed THEN
    RAISE EXCEPTION 'You cannot mark this done';
  END IF;

  UPDATE public.command_tent_plan_items
  SET completed_at = CASE WHEN p_done THEN coalesce(completed_at, now()) ELSE NULL END,
      completed_manually_by = CASE WHEN p_done THEN v_me ELSE NULL END
  WHERE id = it.id;
END;
$$;

-- -----------------------------------------------------------------------------
-- Tasks
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_upsert_task(
  p_id uuid,
  p_plan_item_id uuid,
  p_kind text,
  p_role_key text DEFAULT NULL,
  p_text text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_role text := nullif(btrim(coalesce(p_role_key, '')), '');
  v_id uuid;
  t public.command_tent_tasks%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  IF p_kind NOT IN ('role', 'manual') THEN
    RAISE EXCEPTION 'Pick a role task or a manual task';
  END IF;
  IF char_length(coalesce(v_text, '')) > 200 OR char_length(coalesce(v_note, '')) > 200 THEN
    RAISE EXCEPTION 'Tasks and notes are up to 200 characters';
  END IF;
  IF p_kind = 'role' THEN
    IF v_role IS NULL OR NOT EXISTS (SELECT 1 FROM public.command_tent_role_catalog WHERE key = v_role) THEN
      RAISE EXCEPTION 'Pick a role';
    END IF;
    v_text := NULL;
  ELSE
    IF v_text IS NULL THEN
      RAISE EXCEPTION 'Write what the task is';
    END IF;
    v_role := NULL;
  END IF;

  IF p_id IS NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.command_tent_plan_items
      WHERE id = p_plan_item_id AND team_id = v_team AND level = 'sub_directive'
    ) THEN
      RAISE EXCEPTION 'Sub-directive not found';
    END IF;
    IF NOT public.command_tent_plan_task_editor(v_me, p_plan_item_id) THEN
      RAISE EXCEPTION 'You cannot add tasks here';
    END IF;
    IF (SELECT count(*) FROM public.command_tent_tasks WHERE plan_item_id = p_plan_item_id) >= 30 THEN
      RAISE EXCEPTION 'A sub-directive can have up to 30 tasks';
    END IF;
    INSERT INTO public.command_tent_tasks (team_id, plan_item_id, kind, role_key, text, note, sort_order, created_by)
    VALUES (
      v_team, p_plan_item_id, p_kind, v_role, v_text, v_note,
      coalesce((SELECT max(sort_order) + 1 FROM public.command_tent_tasks WHERE plan_item_id = p_plan_item_id), 0),
      v_me
    )
    RETURNING id INTO v_id;
    RETURN v_id;
  END IF;

  SELECT * INTO t FROM public.command_tent_tasks WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found';
  END IF;
  IF NOT public.command_tent_plan_task_editor(v_me, t.plan_item_id) THEN
    RAISE EXCEPTION 'You cannot edit this task';
  END IF;

  IF t.kind IS DISTINCT FROM p_kind OR t.role_key IS DISTINCT FROM v_role THEN
    UPDATE public.command_tent_tasks
    SET kind = p_kind, role_key = v_role, text = v_text, note = v_note,
        in_role_now = false, in_role_since = NULL, completed_at = NULL, completed_by = NULL
    WHERE id = t.id;
    PERFORM public.command_tent_plan_eval_roles(t.assignee_id);
  ELSE
    UPDATE public.command_tent_tasks SET text = v_text, note = v_note WHERE id = t.id;
  END IF;
  RETURN t.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_assign_task(p_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  t public.command_tent_tasks%ROWTYPE;
  s public.command_tent_plan_items%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT * INTO t FROM public.command_tent_tasks WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found';
  END IF;
  IF NOT public.command_tent_plan_task_editor(v_me, t.plan_item_id) THEN
    RAISE EXCEPTION 'You cannot assign this task';
  END IF;
  SELECT * INTO s FROM public.command_tent_plan_items WHERE id = t.plan_item_id;

  IF p_user_id IS NOT NULL AND NOT (
    s.assigned_squad_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = p_user_id AND team_id = v_team)
    AND (
      EXISTS (SELECT 1 FROM public.command_tent_members WHERE user_id = p_user_id AND squad_id = s.assigned_squad_id)
      OR EXISTS (SELECT 1 FROM public.command_tent_squads WHERE id = s.assigned_squad_id AND leader_id = p_user_id)
    )
  ) THEN
    RAISE EXCEPTION 'Pick someone in the squad this sub-directive is for';
  END IF;

  IF p_user_id IS NOT DISTINCT FROM t.assignee_id THEN
    RETURN;
  END IF;

  UPDATE public.command_tent_tasks
  SET assignee_id = p_user_id, in_role_now = false, in_role_since = NULL, completed_at = NULL, completed_by = NULL
  WHERE id = t.id;

  IF t.published_at IS NOT NULL THEN
    PERFORM public.command_tent_plan_notify(
      v_team, v_me, p_user_id, 'New order',
      public.friend_rsi_label(v_me) || ' gave you an order: ' || public.command_tent_task_label(t.id)
    );
  END IF;
  PERFORM public.command_tent_plan_eval_roles(p_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_delete_task(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  v_item uuid;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT plan_item_id INTO v_item FROM public.command_tent_tasks WHERE id = p_id AND team_id = v_team;
  IF v_item IS NULL THEN
    RAISE EXCEPTION 'Task not found';
  END IF;
  IF NOT public.command_tent_plan_task_editor(v_me, v_item) THEN
    RAISE EXCEPTION 'You cannot remove this task';
  END IF;
  DELETE FROM public.command_tent_tasks WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_set_task_published(p_id uuid, p_published boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  t public.command_tent_tasks%ROWTYPE;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT * INTO t FROM public.command_tent_tasks WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found';
  END IF;
  IF NOT public.command_tent_plan_task_editor(v_me, t.plan_item_id) THEN
    RAISE EXCEPTION 'You cannot publish this task';
  END IF;

  UPDATE public.command_tent_tasks
  SET published_at = CASE WHEN p_published THEN coalesce(published_at, now()) ELSE NULL END,
      in_role_now = CASE WHEN p_published THEN in_role_now ELSE false END,
      in_role_since = CASE WHEN p_published THEN in_role_since ELSE NULL END
  WHERE id = t.id;

  IF p_published AND t.published_at IS NULL THEN
    PERFORM public.command_tent_plan_notify(
      v_team, v_me, t.assignee_id, 'New order',
      public.friend_rsi_label(v_me) || ' gave you an order: ' || public.command_tent_task_label(t.id)
    );
    PERFORM public.command_tent_plan_eval_roles(t.assignee_id);
  END IF;
END;
$$;

-- Manual tasks: the assignee or a leader ticks it; only a leader can undo it.
CREATE OR REPLACE FUNCTION public.command_tent_set_task_done(p_id uuid, p_done boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid := public.command_tent_team_of(v_me);
  t public.command_tent_tasks%ROWTYPE;
  v_leader boolean;
BEGIN
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'You are not in a Command Tent';
  END IF;
  SELECT * INTO t FROM public.command_tent_tasks WHERE id = p_id AND team_id = v_team FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found';
  END IF;
  IF t.kind <> 'manual' THEN
    RAISE EXCEPTION 'Role tasks complete from telemetry';
  END IF;
  v_leader := public.command_tent_plan_task_editor(v_me, t.plan_item_id);
  IF p_done THEN
    IF NOT (v_leader OR (t.assignee_id = v_me AND t.published_at IS NOT NULL)) THEN
      RAISE EXCEPTION 'Only the person on this task or a leader can tick it off';
    END IF;
  ELSIF NOT v_leader THEN
    RAISE EXCEPTION 'Only a leader can undo a finished task';
  END IF;

  UPDATE public.command_tent_tasks
  SET completed_at = CASE WHEN p_done THEN coalesce(completed_at, now()) ELSE NULL END,
      completed_by = CASE WHEN p_done THEN v_me ELSE NULL END
  WHERE id = t.id;
END;
$$;

-- -----------------------------------------------------------------------------
-- Templates (belong to the member, outlive any team)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.command_tent_save_template(p_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_structure jsonb;
  v_id uuid;
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander can save a template';
  END IF;
  IF char_length(v_name) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'Template names are 1 to 60 characters';
  END IF;

  SELECT jsonb_build_object(
    'mission', m.title,
    'directives', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'title', d.title,
        'sub_directives', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'title', s.title,
            'tasks', coalesce((
              SELECT jsonb_agg(jsonb_build_object('kind', k.kind, 'role_key', k.role_key, 'text', k.text, 'note', k.note)
                ORDER BY k.sort_order, k.created_at)
              FROM public.command_tent_tasks k WHERE k.plan_item_id = s.id
            ), '[]'::jsonb)
          ) ORDER BY s.sort_order, s.created_at)
          FROM public.command_tent_plan_items s WHERE s.parent_id = d.id
        ), '[]'::jsonb)
      ) ORDER BY d.sort_order, d.created_at)
      FROM public.command_tent_plan_items d WHERE d.parent_id = m.id
    ), '[]'::jsonb)
  )
  INTO v_structure
  FROM public.command_tent_plan_items m
  WHERE m.team_id = v_team AND m.level = 'mission';

  IF v_structure IS NULL THEN
    RAISE EXCEPTION 'Write a plan before saving it as a template';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.command_tent_plan_templates WHERE owner_id = v_me AND name = v_name)
     AND (SELECT count(*) FROM public.command_tent_plan_templates WHERE owner_id = v_me) >= 25 THEN
    RAISE EXCEPTION 'You can keep up to 25 templates';
  END IF;

  INSERT INTO public.command_tent_plan_templates (owner_id, name, structure)
  VALUES (v_me, v_name, v_structure)
  ON CONFLICT (owner_id, name) DO UPDATE
  SET structure = EXCLUDED.structure, updated_at = now()
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Fills an empty plan with the template's structure, all drafts, every task an open slot.
CREATE OR REPLACE FUNCTION public.command_tent_load_template(p_template_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
  v_structure jsonb;
  v_mission uuid;
  v_dir uuid;
  v_sub uuid;
  d record;
  s record;
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me FOR UPDATE;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander can load a template';
  END IF;
  SELECT structure INTO v_structure FROM public.command_tent_plan_templates WHERE id = p_template_id AND owner_id = v_me;
  IF v_structure IS NULL THEN
    RAISE EXCEPTION 'Template not found';
  END IF;
  IF EXISTS (SELECT 1 FROM public.command_tent_plan_items WHERE team_id = v_team) THEN
    RAISE EXCEPTION 'Clear the current plan before loading a template';
  END IF;

  INSERT INTO public.command_tent_plan_items (team_id, level, title, created_by)
  VALUES (v_team, 'mission', left(coalesce(nullif(btrim(v_structure ->> 'mission'), ''), 'Mission'), 120), v_me)
  RETURNING id INTO v_mission;

  FOR d IN
    SELECT value, ordinality FROM jsonb_array_elements(coalesce(v_structure -> 'directives', '[]'::jsonb)) WITH ORDINALITY
    LIMIT 20
  LOOP
    INSERT INTO public.command_tent_plan_items (team_id, parent_id, level, title, sort_order, created_by)
    VALUES (
      v_team, v_mission, 'directive',
      left(coalesce(nullif(btrim(d.value ->> 'title'), ''), 'Directive'), 120), d.ordinality, v_me
    )
    RETURNING id INTO v_dir;

    FOR s IN
      SELECT value, ordinality FROM jsonb_array_elements(coalesce(d.value -> 'sub_directives', '[]'::jsonb)) WITH ORDINALITY
      LIMIT 20
    LOOP
      INSERT INTO public.command_tent_plan_items (team_id, parent_id, level, title, sort_order, created_by)
      VALUES (
        v_team, v_dir, 'sub_directive',
        left(coalesce(nullif(btrim(s.value ->> 'title'), ''), 'Sub-directive'), 120), s.ordinality, v_me
      )
      RETURNING id INTO v_sub;

      INSERT INTO public.command_tent_tasks (team_id, plan_item_id, kind, role_key, text, note, sort_order, created_by)
      SELECT v_team, v_sub, k.value ->> 'kind',
             CASE WHEN k.value ->> 'kind' = 'role' THEN k.value ->> 'role_key' END,
             CASE WHEN k.value ->> 'kind' = 'manual' THEN left(btrim(k.value ->> 'text'), 200) END,
             left(nullif(btrim(coalesce(k.value ->> 'note', '')), ''), 200),
             k.ordinality, v_me
      FROM jsonb_array_elements(coalesce(s.value -> 'tasks', '[]'::jsonb)) WITH ORDINALITY k(value, ordinality)
      WHERE (k.value ->> 'kind' = 'role'
             AND EXISTS (SELECT 1 FROM public.command_tent_role_catalog c WHERE c.key = k.value ->> 'role_key'))
         OR (k.value ->> 'kind' = 'manual' AND nullif(btrim(coalesce(k.value ->> 'text', '')), '') IS NOT NULL)
      ORDER BY k.ordinality
      LIMIT 30;
    END LOOP;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.command_tent_delete_template(p_template_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
BEGIN
  DELETE FROM public.command_tent_plan_templates WHERE id = p_template_id AND owner_id = v_me;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found';
  END IF;
END;
$$;

DO $command_tent_plan_grants$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'command_tent_upsert_plan_item(uuid, text, uuid, text, uuid)',
    'command_tent_delete_plan_item(uuid)',
    'command_tent_set_plan_item_published(uuid, boolean)',
    'command_tent_set_plan_item_done(uuid, boolean)',
    'command_tent_upsert_task(uuid, uuid, text, text, text, text)',
    'command_tent_assign_task(uuid, uuid)',
    'command_tent_delete_task(uuid)',
    'command_tent_set_task_published(uuid, boolean)',
    'command_tent_set_task_done(uuid, boolean)',
    'command_tent_save_template(text)',
    'command_tent_load_template(uuid)',
    'command_tent_delete_template(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END
$command_tent_plan_grants$;

-- -----------------------------------------------------------------------------
-- Realtime
-- -----------------------------------------------------------------------------
DO $command_tent_plan_rt$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['command_tent_plan_items', 'command_tent_tasks'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END
$command_tent_plan_rt$;
