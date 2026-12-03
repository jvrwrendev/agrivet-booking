-- Restore any bookings archived by the removed auto-archive feature, if those columns exist.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bookings' AND column_name = 'isArchived'
  ) THEN
    EXECUTE 'UPDATE "bookings" SET "isArchived" = false, "archivedAt" = NULL WHERE "isArchived" = true';
  END IF;
END $$;

-- DropIndex
DROP INDEX IF EXISTS "bookings_isArchived_status_completedAt_idx";

-- AlterTable
ALTER TABLE "bookings"
  DROP COLUMN IF EXISTS "completedAt",
  DROP COLUMN IF EXISTS "isArchived",
  DROP COLUMN IF EXISTS "archivedAt";
