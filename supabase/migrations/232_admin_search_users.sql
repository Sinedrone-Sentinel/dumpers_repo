-- Admin Panel: search every account by RSI handle, Google name or email,
-- whatever the role or RSI verification. Officers and super-admins only.
CREATE OR REPLACE FUNCTION public.admin_search_users(
  p_query text,
  p_limit integer DEFAULT 10,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_query text := btrim(COALESCE(p_query, ''));
  v_pattern text;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 50);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_users jsonb;
  v_total integer;
BEGIN
  PERFORM public.admin_require_officer();

  IF char_length(v_query) < 2 THEN
    RETURN jsonb_build_object('users', '[]'::jsonb, 'total', 0);
  END IF;
  IF char_length(v_query) > 100 THEN
    v_query := left(v_query, 100);
  END IF;

  -- Typed % and _ match themselves, not any text.
  v_pattern := '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  SELECT count(*)
  INTO v_total
  FROM public.profiles p
  WHERE p.rsi_handle ILIKE v_pattern
     OR p.display_name ILIKE v_pattern
     OR p.email ILIKE v_pattern;

  SELECT COALESCE(jsonb_agg(to_jsonb(row) ORDER BY row.exact DESC, row.created_at DESC, row.id), '[]'::jsonb)
  INTO v_users
  FROM (
    SELECT
      p.id,
      p.email,
      p.display_name,
      p.avatar_url,
      p.rsi_handle,
      p.rsi_handle_verified,
      p.rsi_handle_verified_at,
      p.role,
      p.created_at,
      (lower(p.rsi_handle) = lower(v_query) OR lower(p.email) = lower(v_query)) AS exact
    FROM public.profiles p
    WHERE p.rsi_handle ILIKE v_pattern
       OR p.display_name ILIKE v_pattern
       OR p.email ILIKE v_pattern
    ORDER BY exact DESC, p.created_at DESC, p.id
    LIMIT v_limit
    OFFSET v_offset
  ) row;

  RETURN jsonb_build_object(
    'users', COALESCE(v_users, '[]'::jsonb),
    'total', COALESCE(v_total, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_search_users(text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_search_users(text, integer, integer) TO authenticated;
