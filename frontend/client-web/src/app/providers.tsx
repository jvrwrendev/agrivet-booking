import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { RolesPermissionsProvider } from "@/features/roles-permissions/hooks/useRolesPermissionsStore";
import { RealtimeProvider } from "@/features/realtime/RealtimeProvider";
import { NotificationsProvider } from "@/features/notifications/hooks/useNotifications";
import { BrandingProvider } from "@/features/settings/hooks/useBranding";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <BrandingProvider>
      <AuthProvider>
        <RolesPermissionsProvider>
          <RealtimeProvider>
            <NotificationsProvider>
              <TooltipProvider delayDuration={150}>
                {children}
                <Toaster />
              </TooltipProvider>
            </NotificationsProvider>
          </RealtimeProvider>
        </RolesPermissionsProvider>
      </AuthProvider>
    </BrandingProvider>
  );
}
