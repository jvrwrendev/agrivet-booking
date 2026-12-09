import { useNavigate } from "react-router-dom";
import { LogOut, ShieldOff } from "lucide-react";

import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/permissions";

/**
 * Rendered for an administrator whose role currently has no module access.
 * This can happen after a Super Admin revokes every permission from a role;
 * the account stays authenticated but is told what to do next.
 */
export function NoAccessPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    navigate("/login", { replace: true });
    void logout();
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <ShieldOff className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-foreground">
          No modules assigned
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {user ? ROLE_LABELS[user.role] : "Your role"} does not have access to
          any administrative module yet. Ask a Super Admin to grant permissions
          in Roles &amp; Permissions, then reload.
        </p>
        <Button className="mt-6" variant="outline" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" aria-hidden />
          Sign in with a different account
        </Button>
      </div>
    </div>
  );
}
