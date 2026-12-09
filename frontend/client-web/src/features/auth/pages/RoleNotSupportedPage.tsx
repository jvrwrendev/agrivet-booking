import { useNavigate } from "react-router-dom";
import { LogOut, Smartphone, ShieldOff } from "lucide-react";

import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/common/BrandLogo";
import { ROLE_LABELS } from "@/lib/permissions";
import { APP_FULL_NAME } from "@/lib/constants";

/**
 * Shown when an authenticated account is not an administrator.
 * The web console is an administrative surface; agent and branch workflows
 * live in the mobile app, and the API enforces the same boundary.
 */
export function RoleNotSupportedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    navigate("/login", { replace: true });
    void logout();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <BrandLogo className="mx-auto h-12 w-12" />
        <div className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark">
          <Smartphone className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          Use the mobile app
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {APP_FULL_NAME} web console is for administrators. Signed in as{" "}
          <span className="font-medium text-foreground">
            {user ? ROLE_LABELS[user.role] : "an unknown role"}
          </span>
          {user ? ` (${user.fullName})` : ""}. Agent and branch workflows are
          available in the AGRIVET mobile app.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button onClick={handleSignOut}>
            <LogOut className="h-4 w-4" aria-hidden />
            Sign in with a different account
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldOff className="h-3.5 w-3.5" aria-hidden />
            Administrative modules remain restricted by role.
          </p>
        </div>
      </div>
    </div>
  );
}
