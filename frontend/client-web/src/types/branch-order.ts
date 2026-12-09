import type { StatusHistoryEntry } from "./order-history";

export type BranchOrderStatus =
  | "pending"
  | "assigned"
  | "accepted"
  | "admin_accepted"
  | "review_order"
  | "processing"
  | "ready"
  | "ready_for_delivery"
  | "received"
  | "completed"
  | "rejected";

export interface BranchOrderItem {
  productId?: string;
  sku?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface BranchOrder {
  id: string;
  reference: string;
  branchId: string;
  branchName: string;
  branchManager?: string | null;
  branchContact?: string | null;
  branchAddress?: string | null;
  orderDate: string;
  items: BranchOrderItem[];
  totalQuantity: number;
  subtotal: number;
  discount: number;
  totalAmount: number;
  status: BranchOrderStatus;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
  assignedAdminId?: string | null;
  assignedAdminName?: string | null;
  assignedById?: string | null;
  assignedByName?: string | null;
  assignmentDate?: string | null;
  statusHistory?: StatusHistoryEntry[];
}