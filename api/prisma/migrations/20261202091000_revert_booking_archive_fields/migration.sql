-- Restore any bookings archived by the removed auto-archive feature.
UPDATE "bookings"
SET "isArchived" = false,
    "archivedAt" = NULL
WHERE "isArchived" = true;

-- DropIndex
DROP INDEX IF EXISTS "bookings_isArchived_status_completedAt_idx";

-- AlterTable
ALTER TABLE "bookings"
  DROP COLUMN IF EXISTS "completedAt",
  DROP COLUMN IF EXISTS "isArchived",
  DROP COLUMN IF EXISTS "archivedAt";
