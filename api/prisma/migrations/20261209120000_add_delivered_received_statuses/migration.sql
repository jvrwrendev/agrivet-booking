-- Add delivery-confirmation statuses.
-- Agent orders: READY_FOR_DELIVERY -> DELIVERED (agent) -> COMPLETED (admin)
-- Branch orders: READY_FOR_DELIVERY -> RECEIVED (branch) -> COMPLETED (admin)
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'DELIVERED';
ALTER TYPE "BranchOrderStatus" ADD VALUE IF NOT EXISTS 'RECEIVED';
