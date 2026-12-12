-- =============================================================================
-- 229: What's New and What's Coming Soon cannot both be active
-- =============================================================================
-- What's New (patch:whats-new) is a major LIVE release and stays until the
-- next LIVE patch retires it. What's Coming Soon (patch:whats-coming) is any
-- PTU patch, lasts 7 days, and a newer PTU replaces it and restarts that timer.
-- Ingest of either key deletes the other. retireOnly deletes keys and inserts
-- nothing. Apply after 228_dumper_mission_dropoff.sql.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.ingest_whats_new_entries(p_entries jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row jsonb;
  v_issue text;
  v_version text;
  v_headline text;
  v_kind text;
  v_category text;
  v_cat_id uuid;
  v_inserted int := 0;
  v_skipped int := 0;
  v_detected timestamptz;
  v_rowcount int;
  v_ttl_override integer;
  v_replace boolean;
  v_never boolean;
  v_retire_only boolean;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_entries IS NULL OR jsonb_typeof(p_entries) <> 'array' THEN
    RAISE EXCEPTION 'p_entries must be a JSON array';
  END IF;

  FOR v_row IN SELECT value FROM jsonb_array_elements(p_entries)
  LOOP
    v_issue := nullif(trim(COALESCE(v_row->>'issueKey', v_row->>'entryKey', '')), '');
    v_version := nullif(trim(COALESCE(v_row->>'version', v_row->>'launcherVersion', '')), '');
    v_headline := nullif(trim(COALESCE(v_row->>'headline', '')), '');
    v_kind := lower(nullif(trim(COALESCE(v_row->>'kind', '')), ''));
    v_category := COALESCE(nullif(trim(v_row->>'category'), ''), 'General');
    v_replace := lower(COALESCE(v_row->>'replaceByIssueKey', v_row->>'replace_by_issue_key', '')) IN ('true', 't', '1');
    v_never := lower(COALESCE(v_row->>'neverExpires', v_row->>'never_expires', '')) IN ('true', 't', '1');
    v_retire_only := lower(COALESCE(v_row->>'retireOnly', v_row->>'retire_only', '')) IN ('true', 't', '1');
    IF v_kind IS NULL OR v_kind NOT IN ('game', 'site') THEN
      v_kind := 'game';
    END IF;

    IF v_row ? 'retireIssueKeys' AND jsonb_typeof(v_row->'retireIssueKeys') = 'array' THEN
      DELETE FROM public.whats_new_entries
      WHERE issue_key IN (SELECT jsonb_array_elements_text(v_row->'retireIssueKeys'));
    END IF;

    IF v_retire_only THEN
      CONTINUE;
    END IF;

    IF v_issue IS NULL OR v_version IS NULL THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    IF v_issue = 'patch:whats-new' THEN
      DELETE FROM public.whats_new_entries WHERE issue_key = 'patch:whats-coming';
    ELSIF v_issue = 'patch:whats-coming' THEN
      DELETE FROM public.whats_new_entries WHERE issue_key = 'patch:whats-new';
    END IF;

    IF v_replace THEN
      DELETE FROM public.whats_new_entries WHERE issue_key = v_issue;
    END IF;

    IF NOT v_replace AND EXISTS (
      SELECT 1
      FROM public.whats_new_entries e
      WHERE e.issue_key = v_issue
        AND e.version = v_version
    ) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    IF NOT v_replace AND v_headline IS NOT NULL AND EXISTS (
      SELECT 1
      FROM public.whats_new_entries e
      WHERE e.version = v_version
        AND e.headline = v_headline
    ) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    BEGIN
      v_detected := COALESCE((v_row->>'detectedAt')::timestamptz, now());
    EXCEPTION WHEN others THEN
      v_detected := now();
    END;

    v_cat_id := NULLIF(trim(COALESCE(v_row->>'tickerCategoryId', '')), '')::uuid;
    v_ttl_override := NULL;
    IF v_row ? 'ttlDaysOverride' OR v_row ? 'ttl_days_override' THEN
      BEGIN
        v_ttl_override := NULLIF(trim(COALESCE(v_row->>'ttlDaysOverride', v_row->>'ttl_days_override', '')), '')::integer;
      EXCEPTION WHEN others THEN
        v_ttl_override := NULL;
      END;
      IF v_ttl_override IS NOT NULL AND (v_ttl_override < 1 OR v_ttl_override > 366) THEN
        v_ttl_override := NULL;
      END IF;
    END IF;

    IF v_cat_id IS NULL THEN
      v_cat_id := public.resolve_ticker_category_id(
        v_row->>'tickerCategorySlug',
        v_category,
        v_kind,
        v_issue,
        v_version
      );
    END IF;

    IF v_cat_id IS NOT NULL THEN
      SELECT c.entry_kind INTO v_kind
      FROM public.ticker_categories c
      WHERE c.id = v_cat_id;
    END IF;

    INSERT INTO public.whats_new_entries (
      issue_key, version, category, action, headline, items, detected_at, kind, ticker_category_id, ttl_days_override, never_expires
    ) VALUES (
      v_issue,
      v_version,
      v_category,
      COALESCE(nullif(trim(v_row->>'action'), ''), 'updated'),
      COALESCE(v_headline, v_issue),
      COALESCE(v_row->'items', '[]'::jsonb),
      v_detected,
      v_kind,
      v_cat_id,
      v_ttl_override,
      v_never
    )
    ON CONFLICT (issue_key, version) DO NOTHING;

    GET DIAGNOSTICS v_rowcount = ROW_COUNT;
    IF v_rowcount > 0 THEN
      v_inserted := v_inserted + 1;
    ELSE
      v_skipped := v_skipped + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_skipped
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ingest_whats_new_entries(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_whats_new_entries(jsonb) TO authenticated, service_role;
