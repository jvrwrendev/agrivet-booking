import type { Role } from "./role";

export interface AddressRef {
  code: string;
  name: string;
}

export interface AddressParts {
  street: string;
  purok: string;
  barangay: AddressRef;
  city: AddressRef;
  province: AddressRef;
  region: AddressRef;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type AccountStatus =
  | "active"
  | "inactive"
  | "suspended"
  | "pending"
  | "approved"
  | "declined";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  username: string;
  role: Role;
  status: AccountStatus;
  emailVerified: boolean;
  avatar?: string;
  contactNumber?: string;
  address?: string;
  addressParts?: AddressParts;
  latitude?: number;
  longitude?: number;
  lastLogin?: string;
  createdAt: string;
  agentId?: string;
  branchId?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  remember?: boolean;
}

export interface RegisterCredentials {
  role: Role;
  name: string;
  ownerName?: string;
  email: string;
  contactNumber: string;
  addressParts: AddressParts;
  coordinates?: Coordinates | null;
  password: string;
  confirmPassword: string;
  avatar?: string;
}

export interface UpdateProfileInput {
  fullName: string;
  email: string;
  contactNumber: string;
  address: string;
  addressParts?: AddressParts;
  coordinates?: Coordinates | null;
  avatar?: string;
}
