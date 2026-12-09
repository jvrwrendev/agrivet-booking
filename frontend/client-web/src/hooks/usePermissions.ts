import { useEffect, useState } from "react";
import {
  ADMIN_ROLES,
  ROLE_PERMISSIONS,
  type Permission,
  type Role,
} from "@/lib/permissions";
import { useAuth } from "./useAuth";
import { useRolesPermissionsStore } from "@/features/roles-permissions/hooks/useRolesPermissionsStore";

export function usePermissions() {
  const { user } = useAuth();
  const { getRolePermissions } = useRolesPermissionsStore();
  const role: Role | null = user?.role ?? null;

  // The System Admin role is authoritative: it always keeps full access and
  // cannot be locked out by a stale or accidental client-side revocation.
  const permissions =
    role === "SUPER_ADMIN"
      ? ROLE_PERMISSIONS.SUPER_ADMIN
      : getRolePermissions(role);

  const can = (permission: Permission): boolean =>
    !!role && permissions.includes(permission);

  const canAny = (allowed: Permission[]): boolean =>
    !!role && allowed.some((p) => permissions.includes(p));

  const canAll = (allowed: Permission[]): boolean =>
    !!role && allowed.every((p) => permissions.includes(p));

  return {
    role,
    permissions,
    can,
    canAny,
    canAll,
    isAdminRole: !!role && ADMIN_ROLES.includes(role),
    isSuperAdmin: role === "SUPER_ADMIN",
    isAdmin: role === "ADMIN",
    isAgent: role === "AGENT",
    isBranch: role === "BRANCH",
  };
}

export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}