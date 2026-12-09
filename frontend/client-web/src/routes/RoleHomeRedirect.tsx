import { Navigate } from "react-router-dom";

import { navGroups } from "@/components/layout/nav-config";
import { usePermissions } from "@/hooks/usePermissions";
import type { Permission } from "@/lib/permissions";

/** First navigation destination the current role is allowed to open. */
export function firstAuthorizedRoute(
  can: (permission: Permission) => boolean,
): string | null {
  for (const group of navGroups) {
    for (const item of group.items) {
      if (can(item.permission)) return item.href;
    }
  }
  return null;
}

export function useRoleHome(): string {
  const { can } = usePermissions();
  return firstAuthorizedRoute(can) ?? "/no-access";
}

/**
 * Sends an authenticated user to the first module they can actually use.
 * Administrators normally land on the dashboard; if dashboard access was
 * revoked they continue to the next authorized module instead of hitting the
 * old "No dashboard access" dead end.
 */
export function RoleHomeRedirect() {
  const { isAdminRole } = usePermissions();
  const home = useRoleHome();

  if (!isAdminRole) return <Navigate to="/no-access" replace />;
  return <Navigate to={home} replace />;
}
