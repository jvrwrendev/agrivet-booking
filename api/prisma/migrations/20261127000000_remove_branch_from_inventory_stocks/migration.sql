-- Consolidate any per-branch stock rows into one row per product before
-- dropping branchId. Keep the oldest row id/createdAt; sum stock quantities,
-- take the highest minimum, and recompute status from the combined totals.
UPDATE "inventory_stocks" AS keep
SET
  "currentStock" = totals.total_current,
  "reservedStock" = totals.total_reserved,
  "minimumStock" = totals.max_minimum,
  "status" = (CASE
    WHEN totals.total_current - totals.total_reserved <= 0 THEN 'OUT_OF_STOCK'
    WHEN totals.total_current - totals.total_reserved <= totals.max_minimum / 2 THEN 'CRITICAL'
    WHEN totals.total_current - totals.total_reserved <= totals.max_minimum THEN 'LOW_STOCK'
    ELSE 'IN_STOCK'
  END)::"StockStatus"
FROM (
  SELECT
    "productId",
    SUM("currentStock") AS total_current,
    SUM("reservedStock") AS total_reserved,
    MAX("minimumStock") AS max_minimum,
    MIN("id") AS oldest_id
  FROM "inventory_stocks"
  GROUP BY "productId"
) AS totals
WHERE keep."id" = totals.oldest_id;

DELETE FROM "inventory_stocks" AS dup
USING (
  SELECT "productId", MIN("id") AS oldest_id
  FROM "inventory_stocks"
  GROUP BY "productId"
) AS keep
WHERE dup."productId" = keep."productId" AND dup."id" <> keep.oldest_id;

-- Drop the branch foreign key, unique constraint, index and column.
-- IF EXISTS keeps this safe if a prior partial run already removed some.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_stocks_branchId_fkey') THEN
    ALTER TABLE "inventory_stocks" DROP CONSTRAINT "inventory_stocks_branchId_fkey";
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_stocks_productId_branchId_key') THEN
    ALTER TABLE "inventory_stocks" DROP CONSTRAINT "inventory_stocks_productId_branchId_key";
  END IF;
END $$;

DROP INDEX IF EXISTS "inventory_stocks_branchId_idx";

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'inventory_stocks' AND column_name = 'branchId') THEN
    ALTER TABLE "inventory_stocks" DROP COLUMN "branchId";
  END IF;
END $$;

-- One stock row per product from here on.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_stocks_productId_key') THEN
    ALTER TABLE "inventory_stocks" ADD CONSTRAINT "inventory_stocks_productId_key" UNIQUE ("productId");
  END IF;
END $$;
