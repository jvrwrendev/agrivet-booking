import type { AddressParts } from "@/lib/utils";

export type AgentStatus =
  | "active"
  | "inactive"
  | "suspended"
  | "pending"
  | "approved"
  | "declined";

export interface Agent {
  id: string;
  agentId?: string | null;
  fullName: string;
  email: string;
  contactNumber: string;
  address: string;
  addressParts: AddressParts;
  avatar?: string | null;
  totalBookings: number;
  status: AgentStatus;
  dateJoined: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string | null;
  approvedByName?: string | null;
  declinedAt?: string | null;
  declineReason?: string | null;
  suspendedAt?: string | null;
  suspendReason?: string | null;
}

export interface AgentFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword?: string;
  contactNumber: string;
  addressParts: AddressParts;
  status: AgentStatus;
}
