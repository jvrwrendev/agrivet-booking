-- Extra audit context. Existing rows keep their data and default to SUCCESS.
ALTER TABLE "audit_logs"
  ADD COLUMN "actorRole" TEXT,
  ADD COLUMN "status" TEXT NOT NULL DEFAULT 'SUCCESS',
  ADD COLUMN "previousValues" JSONB,
  ADD COLUMN "newValues" JSONB;

CREATE INDEX "audit_logs_status_createdAt_idx" ON "audit_logs"("status", "createdAt");
