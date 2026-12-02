import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";

import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/hooks/useAuth";
import { useMyOrders } from "@/features/orders/hooks/useMyOrders";
import { navGroups } from "./nav-config";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/common/BrandLogo";
import { ROLE_LABELS } from "@/lib/permissions";

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const { can } = usePermissions();
  const { user, logout } = useAuth();
  const { activeCount } = useMyOrders();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    onNavigate?.();
    navigate("/login", { replace: true });
    void logout();
  };

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-white/10 bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 shrink-0 items-center gap-3 px-4">
        <BrandLogo className="h-10 w-10 rounded-lg bg-white/10 p-1" />
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm font-semibold text-sidebar-foreground">
            Agrivet Admin
          </span>
          <span className="mt-0.5 truncate text-xs text-sidebar-foreground/60">
            Booking &amp; Inventory
          </span>
        </div>
      </div>

      {user && (
        <div className="shrink-0 px-3 pb-4 pt-3">
          <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
            <div className="truncate text-sm font-medium text-sidebar-foreground">
              {user.fullName}
            </div>
            <Badge
              variant="secondary"
              className="mt-1 border border-white/10 bg-white/10 px-1.5 py-0 text-xs font-medium text-sidebar-foreground"
            >
              {ROLE_LABELS[user.role]}
            </Badge>
          </div>
        </div>
      )}

      <nav
        className="sidebar-nav-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-4"
        aria-label="Main navigation"
      >
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => can(item.permission));
          if (visibleItems.length === 0) return null;
          return (
            <div
              key={group.label}
              className="border-t border-white/10 pt-5 first:border-0 first:pt-0"
            >
              <h2 className="px-2 pb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/55">
                {group.label}
              </h2>
              <ul className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isMatch = item.end
                    ? location.pathname === item.href
                    : location.pathname === item.href ||
                      location.pathname.startsWith(`${item.href}/`);
                  const isExcluded = (item.excludePaths ?? []).some(
                    (path) =>
                      location.pathname === path ||
                      location.pathname.startsWith(`${path}/`)
                  );
                  const isCurrent = isMatch && !isExcluded;
                  return (
                    <li key={item.href}>
                      <Link
                        to={item.href}
                        onClick={onNavigate}
                        aria-current={isCurrent ? "page" : undefined}
                        className={cn(
                          "relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
                          isCurrent
                            ? "bg-primary-dark font-medium text-white"
                            : "text-sidebar-foreground/65 hover:bg-white/10 hover:text-sidebar-foreground"
                        )}
                      >
                        {isCurrent && (
                          <span
                            className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary"
                            aria-hidden
                          />
                        )}
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] shrink-0",
                            isCurrent
                              ? "text-white"
                              : "text-sidebar-foreground/55"
                          )}
                          aria-hidden
                        />
                        <span className="truncate">{item.title}</span>
                        {item.href === "/orders" && activeCount > 0 && (
                          <Badge
                            variant="muted"
                            className="ml-auto shrink-0 border-white/10 bg-white/10 px-1.5 py-0 text-xs tabular-nums text-sidebar-foreground"
                          >
                            {activeCount}
                          </Badge>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-white/10 p-3">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start border-white/15 bg-transparent text-sidebar-foreground hover:bg-white/10 hover:text-sidebar-foreground"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" aria-hidden />
          Sign out
        </Button>
        <div className="px-1 text-xs text-sidebar-foreground/50">
          v1.0.0 • {new Date().getFullYear()}
        </div>
      </div>
    </aside>
  );
}
