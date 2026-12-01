-- Live Tracker drop-off places sent by BP Dumper. Members only SELECT their own rows.

ALTER TABLE public.dumper_active_missions
  ADD COLUMN IF NOT EXISTS dropoff jsonb;

COMMENT ON COLUMN public.dumper_active_missions.dropoff IS
  'Current turn-in from Game.log: kind, generator, contract, place, text, and body-local x/y/z. Null when the mission has no drop-off yet.';
