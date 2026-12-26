-- 247: hard rate limit for third-party blueprint sync
-- A valid tp_ key is refused with 429 when it exceeds the window.
-- Apply after 246.

CREATE TABLE public.third_party_invoke_buckets (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES public.third_party_clients (id),
  kind text NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now(),
  invoke_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, client_id, kind)
);

ALTER TABLE public.third_party_invoke_buckets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.third_party_invoke_buckets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.third_party_invoke_buckets TO service_role;

CREATE OR REPLACE FUNCTION public.third_party_note_invoke(
  p_user_id uuid,
  p_client_id text,
  p_kind text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text := lower(trim(COALESCE(p_kind, '')));
  v_window_secs integer := 60;
  v_limit integer;
  v_count integer;
  v_window_start timestamptz;
  v_retry integer;
BEGIN
  IF p_user_id IS NULL OR p_client_id IS NULL OR p_client_id = '' THEN
    RETURN jsonb_build_object('ok', false, 'blocked', true, 'retry_after_sec', 60);
  END IF;

  IF v_kind NOT IN ('get', 'blueprint', 'sync') THEN
    v_kind := 'blueprint';
  END IF;

  v_limit := CASE v_kind
    WHEN 'get' THEN 20
    WHEN 'sync' THEN 4
    ELSE 40
  END;

  DELETE FROM public.third_party_invoke_buckets
  WHERE window_start < (now() - interval '2 days');

  INSERT INTO public.third_party_invoke_buckets (user_id, client_id, kind, window_start, invoke_count)
  VALUES (p_user_id, p_client_id, v_kind, now(), 1)
  ON CONFLICT (user_id, client_id, kind) DO UPDATE
  SET
    window_start = CASE
      WHEN public.third_party_invoke_buckets.window_start < (now() - make_interval(secs => v_window_secs))
        THEN now()
      ELSE public.third_party_invoke_buckets.window_start
    END,
    invoke_count = CASE
      WHEN public.third_party_invoke_buckets.window_start < (now() - make_interval(secs => v_window_secs))
        THEN 1
      ELSE public.third_party_invoke_buckets.invoke_count + 1
    END
  RETURNING invoke_count, window_start INTO v_count, v_window_start;

  IF v_count > v_limit THEN
    v_retry := GREATEST(
      1,
      v_window_secs - FLOOR(EXTRACT(EPOCH FROM (now() - v_window_start)))::integer
    );
    RETURN jsonb_build_object(
      'ok', true,
      'blocked', true,
      'retry_after_sec', v_retry,
      'limit', v_limit
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'blocked', false, 'limit', v_limit);
END;
$$;

REVOKE ALL ON FUNCTION public.third_party_note_invoke(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.third_party_note_invoke(uuid, text, text) TO service_role;
