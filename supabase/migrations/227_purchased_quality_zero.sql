-- 227: Purchased (Q0) stock is saved as quality 0.
--
-- Until now store-bought stock was saved as 500 and shown as "Purchased (Q0)".
-- Materials returned by dismantling a standard item come back at exactly Q500,
-- so 500 now means that. No game band threshold sits exactly on 500, so every
-- saved 500 today is purchased stock. DFP prices Q0 and Q500 the same, so
-- listing prices do not move.
--
-- Not touched: custom_order_blueprints.min_quality and slot_qualities. There
-- 500 is a craft quality, which is what it should be.
--
-- Only rows saved before Dismantled: Q500 shipped (2026-11-28 19:15:54 UTC)
-- are converted, so applying this late never turns Dismantled stock into Purchased.

-- Stock cards: merge a 500 card into an existing 0 card at the same location.
UPDATE public.personal_resource_inventory AS zero
SET quantity = zero.quantity + five.quantity,
    updated_at = now()
FROM public.personal_resource_inventory AS five
WHERE five.quality = 500
  AND five.updated_at < '2026-11-28 19:15:54+00'
  AND zero.quality = 0
  AND zero.user_id = five.user_id
  AND zero.resource_key = five.resource_key
  AND zero.note_key = five.note_key;

DELETE FROM public.personal_resource_inventory AS five
USING public.personal_resource_inventory AS zero
WHERE five.quality = 500
  AND five.updated_at < '2026-11-28 19:15:54+00'
  AND zero.quality = 0
  AND zero.user_id = five.user_id
  AND zero.resource_key = five.resource_key
  AND zero.note_key = five.note_key;

UPDATE public.personal_resource_inventory
SET quality = 0
WHERE quality = 500
  AND updated_at < '2026-11-28 19:15:54+00';

ALTER TABLE public.personal_resource_inventory
  ALTER COLUMN quality SET DEFAULT 0;

-- Commodity order lines.
UPDATE public.custom_order_resource_lines
SET min_quality = 0
WHERE min_quality = 500
  AND created_at < '2026-11-28 19:15:54+00';

ALTER TABLE public.custom_order_resource_lines
  ALTER COLUMN min_quality SET DEFAULT 0;

-- JSON arrays whose elements point at a stock card by quality.
CREATE OR REPLACE FUNCTION pg_temp.purchased_quality_to_zero(p_items jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN jsonb_typeof(p_items) <> 'array' THEN p_items
    ELSE COALESCE(
      (
        SELECT jsonb_agg(
          CASE
            WHEN jsonb_typeof(item) = 'object'
             AND item ? 'quality'
             AND jsonb_typeof(item->'quality') = 'number'
             AND (item->>'quality')::numeric = 500
            THEN jsonb_set(item, '{quality}', '0'::jsonb)
            ELSE item
          END
          ORDER BY ord
        )
        FROM jsonb_array_elements(p_items) WITH ORDINALITY AS t(item, ord)
      ),
      '[]'::jsonb
    )
  END
$$;

UPDATE public.custom_order_resource_lines
SET deduct_plan = pg_temp.purchased_quality_to_zero(deduct_plan)
WHERE deduct_plan @> '[{"quality": 500}]'::jsonb
  AND created_at < '2026-11-28 19:15:54+00';

UPDATE public.custom_order_blueprints
SET deduct_plan = pg_temp.purchased_quality_to_zero(deduct_plan)
WHERE deduct_plan @> '[{"quality": 500}]'::jsonb
  AND created_at < '2026-11-28 19:15:54+00';

UPDATE public.bp_wishlist_items
SET materials = pg_temp.purchased_quality_to_zero(materials)
WHERE materials @> '[{"quality": 500}]'::jsonb
  AND created_at < '2026-11-28 19:15:54+00';

UPDATE public.mining_ledgers
SET data = jsonb_set(
  data,
  '{miningRows}',
  pg_temp.purchased_quality_to_zero(data->'miningRows')
)
WHERE data->'miningRows' @> '[{"quality": 500}]'::jsonb
  AND updated_at < '2026-11-28 19:15:54+00';
