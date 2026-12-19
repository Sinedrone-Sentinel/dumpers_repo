-- 242: Command Tent planning, one switch and unit templates.
--   1. The main mission directive's Draft / Live switch is the only one. Going live publishes
--      every directive, sub-directive and task at once; back to draft hides them all again.
--      Anything added while the plan is live is live straight away. The per-item and per-task
--      publish RPCs are dropped.
--   2. Templates can keep the platoons and squads with their names. Loading one creates any
--      unit the team does not have yet (matched by name) and points directives and
--      sub-directives back at their units. Leaders and members are never saved.
-- Apply after 241.

-- -----------------------------------------------------------------------------
-- One switch
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.command_tent_set_plan_item_published(uuid, boolean);
DROP FUNCTION IF EXISTS public.command_tent_set_task_published(uuid, boolean);

-- New rows follow the mission.
CREATE OR REPLACE FUNCTION public.command_tent_plan_follow_mission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_TABLE_NAME = 'command_tent_plan_items' AND NEW.level = 'mission' THEN
    RETURN NEW;
  END IF;
  NEW.published_at := (
    SELECT published_at FROM public.command_tent_plan_items WHERE team_id = NEW.team_id AND level = 'mission'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_follow_mission() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS command_tent_plan_items_follow_mission ON public.command_tent_plan_items;
CREATE TRIGGER command_tent_plan_items_follow_mission
  BEFORE INSERT ON public.command_tent_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_plan_follow_mission();

DROP TRIGGER IF EXISTS command_tent_tasks_follow_mission ON public.command_tent_tasks;
CREATE TRIGGER command_tent_tasks_follow_mission
  BEFORE INSERT ON public.command_tent_tasks
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_plan_follow_mission();

-- A directive or sub-directive added to a live plan rings its leader.
CREATE OR REPLACE FUNCTION public.command_tent_plan_items_notify_new()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_leader uuid;
BEGIN
  IF NEW.published_at IS NULL OR NEW.level = 'mission' THEN
    RETURN NULL;
  END IF;
  IF NEW.level = 'directive' AND NEW.assigned_platoon_id IS NOT NULL THEN
    SELECT leader_id INTO v_leader FROM public.command_tent_platoons WHERE id = NEW.assigned_platoon_id;
    PERFORM public.command_tent_plan_notify(
      NEW.team_id, NEW.created_by, v_leader, 'New directive',
      public.friend_rsi_label(NEW.created_by) || ' gave your platoon a directive: ' || NEW.title
    );
  ELSIF NEW.level = 'sub_directive' AND NEW.assigned_squad_id IS NOT NULL THEN
    SELECT leader_id INTO v_leader FROM public.command_tent_squads WHERE id = NEW.assigned_squad_id;
    PERFORM public.command_tent_plan_notify(
      NEW.team_id, NEW.created_by, v_leader, 'New sub-directive',
      public.friend_rsi_label(NEW.created_by) || ' gave your squad a sub-directive: ' || NEW.title
    );
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_plan_items_notify_new() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS command_tent_plan_items_notify_new ON public.command_tent_plan_items;
CREATE TRIGGER command_tent_plan_items_notify_new
  AFTER INSERT ON public.command_tent_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.command_tent_plan_items_notify_new();

-- The Commander puts the whole plan live, or back to draft.
CREATE OR REPLACE FUNCTION public.command_tent_set_plan_live(p_live boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me uuid := public.command_tent_require_user();
  v_team uuid;
  m public.command_tent_plan_items%ROWTYPE;
  v_now timestamptz := now();
  r record;
BEGIN
  SELECT id INTO v_team FROM public.command_tent_teams WHERE commander_id = v_me FOR UPDATE;
  IF v_team IS NULL THEN
    RAISE EXCEPTION 'Only the Commander puts the plan live';
  END IF;
  SELECT * INTO m FROM public.command_tent_plan_items WHERE team_id = v_team AND level = 'mission' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Write the main mission directive first';
  END IF;

  IF coalesce(p_live, false) THEN
    IF m.published_at IS NOT NULL THEN
      RETURN;
    END IF;
    UPDATE public.command_tent_plan_items SET published_at = v_now WHERE team_id = v_team;
    UPDATE public.command_tent_tasks SET published_at = v_now WHERE team_id = v_team;

    FOR r IN SELECT user_id FROM public.command_tent_members WHERE team_id = v_team AND user_id <> v_me LOOP
      PERFORM public.command_tent_plan_notify(
        v_team, v_me, r.user_id, 'Mission is live',
        public.friend_rsi_label(v_me) || ' put the mission live: ' || m.title
      );
    END LOOP;
    FOR r IN
      SELECT DISTINCT assignee_id FROM public.command_tent_tasks
      WHERE team_id = v_team AND kind = 'role' AND assignee_id IS NOT NULL
    LOOP
      PERFORM public.command_tent_plan_eval_roles(r.assignee_id);
    END LOOP;
  ELSE
    IF m.published_at IS NULL THEN
      RETURN;
    END IF;
    UPDATE public.command_tent_plan_items SET published_at = NULL WHERE team_id = v_team;
    UPDATE public.command_tent_tasks
    SET published_at = NULL, in_role_now = false, in_role_since = NULL
    WHERE team_id = v_team;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.command_tent_set_plan_live(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_set_plan_live(boolean) TO authenticated;

-- Existing plans: everything follows its mission.
UPDATE public.command_tent_plan_items i
SET published_at = m.published_at
FROM public.command_tent_plan_items m
WHERE m.team_id = i.team_id AND m.level = 'mission' AND i.level <> 'mission'
  AND i.published_at IS DISTINCT FROM m.published_at;

UPDATE public.command_tent_tasks t
SET published_at = m.published_at,
    in_role_now = CASE WHEN m.published_at IS NULL THEN false ELSE t.in_role_now END,
    in_role_since = CASE WHEN m.published_at IS NULL THEN NULL ELSE t.in_role_since END
FROM public.command_tent_plan_items m
WHERE m.team_id = t.team_id AND m.level = 'mission'
  AND t.published_at IS DISTINCT FROM m.published_at;

-- -----------------------------------------------------------------------------
-- Templates with platoons and squads
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.command_tent_save_template(text);

CREATE OR REPLACE FUNCTION public.command_tent_save_template(p_name text, p_include_units boolean DEFAULT false)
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
        'platoon', CASE WHEN p_include_units THEN pl.name END,
        'sub_directives', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'title', s.title,
            'squad', CASE WHEN p_include_units THEN q.name END,
            'tasks', coalesce((
              SELECT jsonb_agg(jsonb_build_object('kind', k.kind, 'role_key', k.role_key, 'text', k.text, 'note', k.note)
                ORDER BY k.sort_order, k.created_at)
              FROM public.command_tent_tasks k WHERE k.plan_item_id = s.id
            ), '[]'::jsonb)
          ) ORDER BY s.sort_order, s.created_at)
          FROM public.command_tent_plan_items s
          LEFT JOIN public.command_tent_squads q ON q.id = s.assigned_squad_id
          WHERE s.parent_id = d.id
        ), '[]'::jsonb)
      ) ORDER BY d.sort_order, d.created_at)
      FROM public.command_tent_plan_items d
      LEFT JOIN public.command_tent_platoons pl ON pl.id = d.assigned_platoon_id
      WHERE d.parent_id = m.id
    ), '[]'::jsonb)
  )
  INTO v_structure
  FROM public.command_tent_plan_items m
  WHERE m.team_id = v_team AND m.level = 'mission';

  IF v_structure IS NULL THEN
    RAISE EXCEPTION 'Write a plan before saving it as a template';
  END IF;

  IF p_include_units THEN
    v_structure := v_structure || jsonb_build_object('platoons', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'name', pl.name,
        'squads', coalesce((
          SELECT jsonb_agg(q.name ORDER BY q.sort_order, q.created_at)
          FROM public.command_tent_squads q WHERE q.platoon_id = pl.id
        ), '[]'::jsonb)
      ) ORDER BY pl.sort_order, pl.created_at)
      FROM public.command_tent_platoons pl WHERE pl.team_id = v_team
    ), '[]'::jsonb));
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

REVOKE ALL ON FUNCTION public.command_tent_save_template(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_save_template(text, boolean) TO authenticated;

-- Fills an empty plan with the template as a draft, every task an open slot. Units the template
-- keeps are created when the team has none by that name; directives and sub-directives go back
-- to the unit with their saved name.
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
  v_platoon uuid;
  v_squad uuid;
  v_name text;
  d record;
  s record;
  p record;
  q record;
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

  IF jsonb_typeof(v_structure -> 'platoons') = 'array' THEN
    FOR p IN SELECT value FROM jsonb_array_elements(v_structure -> 'platoons') LIMIT 10 LOOP
      v_name := left(nullif(btrim(coalesce(p.value ->> 'name', '')), ''), 40);
      CONTINUE WHEN v_name IS NULL;
      SELECT id INTO v_platoon FROM public.command_tent_platoons
      WHERE team_id = v_team AND lower(name) = lower(v_name)
      ORDER BY sort_order, created_at LIMIT 1;
      IF v_platoon IS NULL THEN
        CONTINUE WHEN (SELECT count(*) FROM public.command_tent_platoons WHERE team_id = v_team) >= 10;
        INSERT INTO public.command_tent_platoons (team_id, name, sort_order)
        VALUES (
          v_team, v_name,
          coalesce((SELECT max(sort_order) + 1 FROM public.command_tent_platoons WHERE team_id = v_team), 0)
        )
        RETURNING id INTO v_platoon;
      END IF;

      IF jsonb_typeof(p.value -> 'squads') = 'array' THEN
        FOR q IN SELECT value FROM jsonb_array_elements(p.value -> 'squads') LIMIT 10 LOOP
          v_name := left(nullif(btrim(coalesce(q.value #>> '{}', '')), ''), 40);
          CONTINUE WHEN v_name IS NULL;
          CONTINUE WHEN EXISTS (
            SELECT 1 FROM public.command_tent_squads WHERE platoon_id = v_platoon AND lower(name) = lower(v_name)
          );
          CONTINUE WHEN (SELECT count(*) FROM public.command_tent_squads WHERE platoon_id = v_platoon) >= 10;
          INSERT INTO public.command_tent_squads (team_id, platoon_id, name, sort_order)
          VALUES (
            v_team, v_platoon, v_name,
            coalesce((SELECT max(sort_order) + 1 FROM public.command_tent_squads WHERE platoon_id = v_platoon), 0)
          );
        END LOOP;
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.command_tent_plan_items (team_id, level, title, created_by)
  VALUES (v_team, 'mission', left(coalesce(nullif(btrim(v_structure ->> 'mission'), ''), 'Mission'), 120), v_me)
  RETURNING id INTO v_mission;

  FOR d IN
    SELECT value, ordinality FROM jsonb_array_elements(coalesce(v_structure -> 'directives', '[]'::jsonb)) WITH ORDINALITY
    LIMIT 20
  LOOP
    v_platoon := NULL;
    v_name := nullif(btrim(coalesce(d.value ->> 'platoon', '')), '');
    IF v_name IS NOT NULL THEN
      SELECT id INTO v_platoon FROM public.command_tent_platoons
      WHERE team_id = v_team AND lower(name) = lower(v_name)
      ORDER BY sort_order, created_at LIMIT 1;
    END IF;

    INSERT INTO public.command_tent_plan_items (team_id, parent_id, level, title, assigned_platoon_id, sort_order, created_by)
    VALUES (
      v_team, v_mission, 'directive',
      left(coalesce(nullif(btrim(d.value ->> 'title'), ''), 'Directive'), 120), v_platoon, d.ordinality, v_me
    )
    RETURNING id INTO v_dir;

    FOR s IN
      SELECT value, ordinality FROM jsonb_array_elements(coalesce(d.value -> 'sub_directives', '[]'::jsonb)) WITH ORDINALITY
      LIMIT 20
    LOOP
      v_squad := NULL;
      v_name := nullif(btrim(coalesce(s.value ->> 'squad', '')), '');
      IF v_name IS NOT NULL AND v_platoon IS NOT NULL THEN
        SELECT id INTO v_squad FROM public.command_tent_squads
        WHERE platoon_id = v_platoon AND lower(name) = lower(v_name)
        ORDER BY sort_order, created_at LIMIT 1;
      END IF;

      INSERT INTO public.command_tent_plan_items (team_id, parent_id, level, title, assigned_squad_id, sort_order, created_by)
      VALUES (
        v_team, v_dir, 'sub_directive',
        left(coalesce(nullif(btrim(s.value ->> 'title'), ''), 'Sub-directive'), 120), v_squad, s.ordinality, v_me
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

REVOKE ALL ON FUNCTION public.command_tent_load_template(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.command_tent_load_template(uuid) TO authenticated;
