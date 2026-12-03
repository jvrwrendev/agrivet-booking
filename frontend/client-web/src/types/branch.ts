import type { AddressParts } from "@/lib/utils";

export interface Branch {
  id: string;
  name: string;
  code: string;
  email: string;
  manager: string;
  contactNumber: string;
  address: string;
  addressParts: AddressParts;
  avatar?: string | null;
  totalProducts: number;
  totalStock: number;
  status: "active" | "inactive";
  accountId: string | null;
  accountStatus: import("@/types/auth").AccountStatus | null;
  approvedAt?: string | null;
  approvedByName?: string | null;
  declinedAt?: string | null;
  declineReason?: string | null;
  suspendedAt?: string | null;
  suspendReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BranchFormValues {
  name: string;
  code: string;
  email: string;
  password: string;
  confirmPassword?: string;
  manager: string;
  contactNumber: string;
  addressParts: AddressParts;
  status: "active" | "inactive";
}
