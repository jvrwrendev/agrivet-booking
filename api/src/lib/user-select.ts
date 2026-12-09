import type { Prisma } from "@prisma/client";
import type { AccountStatus, Role } from "@prisma/client";

export const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  emailVerified: true,
  contactNumber: true,
  address: true,
  addressParts: true,
  latitude: true,
  longitude: true,
  avatar: true,
  agentId: true,
  branchId: true,
  approvedAt: true,
  approvedById: true,
  approvedByName: true,
  declinedAt: true,
  declineReason: true,
  suspendedAt: true,
  suspendReason: true,
  statusChangedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type PublicUserRecord = Prisma.UserGetPayload<{
  select: typeof PUBLIC_USER_SELECT;
}>;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  emailVerified: Date | null;
  contactNumber: string | null;
  address: string | null;
  addressParts: Prisma.JsonValue | null;
  latitude: number | null;
  longitude: number | null;
  avatar: string | null;
  agentId: string | null;
  branchId: string | null;
  approvedAt: Date | null;
  approvedById: string | null;
  approvedByName: string | null;
  declinedAt: Date | null;
  declineReason: string | null;
  suspendedAt: Date | null;
  suspendReason: string | null;
  statusChangedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toPublicUser(user: PublicUserRecord): PublicUser {
  return user;
}