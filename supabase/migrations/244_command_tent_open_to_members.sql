-- 244: Command Tent opens to every approved member with a verified RSI handle (was officers and
-- super-admins only while testing). Every Command Tent RPC, RLS policy and the BP Dumper upload
-- already go through this one check. Pending accounts stay out.
-- Apply after 243.

CREATE OR REPLACE FUNCTION public.command_tent_can_use(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_uid
      AND p.role IN ('member', 'officer', 'super-admin')
      AND p.rsi_handle_verified IS TRUE
      AND coalesce(trim(p.rsi_handle), '') <> ''
  );
$$;

REVOKE ALL ON FUNCTION public.command_tent_can_use(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.command_tent_can_use(uuid) TO service_role;
