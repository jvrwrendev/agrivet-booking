-- AlterEnum
ALTER TYPE "AccountStatus" ADD VALUE 'PENDING';
ALTER TYPE "AccountStatus" ADD VALUE 'APPROVED';
ALTER TYPE "AccountStatus" ADD VALUE 'DECLINED';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "approvedByName" TEXT,
ADD COLUMN     "declineReason" TEXT,
ADD COLUMN     "declinedAt" TIMESTAMP(3),
ADD COLUMN     "statusChangedAt" TIMESTAMP(3),
ADD COLUMN     "suspendReason" TEXT,
ADD COLUMN     "suspendedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "account_status_history" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "previousStatus" "AccountStatus",
    "status" "AccountStatus" NOT NULL,
    "reason" TEXT,
    "actorId" TEXT,
    "actorName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_status_history_userId_createdAt_idx" ON "account_status_history"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "account_status_history" ADD CONSTRAINT "account_status_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
