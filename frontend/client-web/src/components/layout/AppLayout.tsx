import { useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { usePermissions } from "@/hooks/usePermissions";
import { useRoleHome } from "@/routes/RoleHomeRedirect";

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { can } = usePermissions();
  const home = useRoleHome();
  const location = useLocation();

  // Dashboard is the preferred landing page but not a hard requirement:
  // administrators without it continue to their next authorized module.
  if (location.pathname === "/dashboard" && !can("dashboard.view")) {
    return <Navigate to={home} replace />;
  }

  return (
    <div className="fixed inset-0 flex h-full w-full overflow-hidden bg-background">
      <div className="hidden h-full shrink-0 lg:block">
        <Sidebar />
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 border-white/10 bg-sidebar p-0 [&>button]:text-sidebar-foreground [&>button]:hover:bg-white/10">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <Header onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <div className="h-full w-full px-4 py-5 md:px-6 md:py-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
