-- =============================================================================
-- 251: Drop custom site analytics; keep rate limits and Dumper last_used_at
-- =============================================================================
-- Removes visitor / tool-time / geo tables, Dumper invoke daily counts, and
-- AI chat invoke fingerprints. Super-admin /analytics now reads Supabase usage.
-- Apply after 250_third_party_drop_app_secret.sql.
-- =============================================================================

DO $cron$
BEGIN
  BEGIN
    PERFORM cron.unschedule('cleanup-site-analytics-30d');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  BEGIN
    PERFORM cron.unschedule('cleanup-dumper-invoke-daily');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  BEGIN
    PERFORM cron.unschedule('cleanup-ai-chat-invoke-daily');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
END;
$cron$;

DROP FUNCTION IF EXISTS public.record_analytics_ping(uuid, text, text, integer, boolean);
DROP FUNCTION IF EXISTS public.record_analytics_ping(uuid, text, text, integer, boolean, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.get_site_analytics_summary(integer);
DROP FUNCTION IF EXISTS public.cleanup_site_analytics_older_than_30_days();
DROP FUNCTION IF EXISTS public.get_dumper_usage_summary(integer);
DROP FUNCTION IF EXISTS public.cleanup_dumper_invoke_daily();
DROP FUNCTION IF EXISTS public.get_ai_chat_usage_summary(integer);
DROP FUNCTION IF EXISTS public.record_ai_chat_event(uuid, text, text, text);
DROP FUNCTION IF EXISTS public.cleanup_ai_chat_invoke_daily();
DROP FUNCTION IF EXISTS public.ai_chat_feature_summary(text, date, date);

DROP TABLE IF EXISTS public.site_analytics_tool_visitor_daily;
DROP TABLE IF EXISTS public.site_analytics_daily_visitors;
DROP TABLE IF EXISTS public.site_analytics_visitors;
DROP TABLE IF EXISTS public.dumper_invoke_daily;
DROP TABLE IF EXISTS public.ai_chat_invoke_daily;
DROP TABLE IF EXISTS public.ai_chat_identity_daily;

CREATE OR REPLACE FUNCTION public.record_dumper_api_invoke(p_api_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF p_api_key IS NULL OR length(trim(p_api_key)) = 0 THEN
    RETURN;
  END IF;

  UPDATE public.user_api_keys
  SET last_used_at = now()
  WHERE api_key = trim(p_api_key);
END;
$fn$;

REVOKE ALL ON FUNCTION public.record_dumper_api_invoke(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_dumper_api_invoke(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_dumper_api_invoke(text) TO service_role;

COMMENT ON FUNCTION public.record_dumper_api_invoke(text) IS
  'Updates user_api_keys.last_used_at for an accepted BP Dumper key. Invoke counts live in Supabase usage, not this database.';
