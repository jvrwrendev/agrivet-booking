import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  User,
  Shield,
  Building2,
  CalendarCheck,
  Package,
  Bell,
  MapPinned,
  Palette,
  ScrollText,
  Settings as SettingsIcon,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { ProfileSection } from "../components/ProfileSection";
import { SecuritySection } from "../components/SecuritySection";
import { GeneralSection } from "../components/GeneralSection";
import { BookingSection } from "../components/BookingSection";
import { InventorySection } from "../components/InventorySection";
import { NotificationsSection } from "../components/NotificationsSection";
import { TrackingSection } from "../components/TrackingSection";
import { AppearanceSection } from "../components/AppearanceSection";
import { AuditLogsSection } from "../components/AuditLogsSection";
import { SystemSection } from "../components/SystemSection";

const SECTIONS = [
  { id: "profile", label: "My Profile", icon: User, adminOnly: false },
  { id: "security", label: "Security", icon: Shield, adminOnly: false },
  { id: "general", label: "General", icon: Building2, adminOnly: true },
  { id: "booking", label: "Booking & Orders", icon: CalendarCheck, adminOnly: true },
  { id: "inventory", label: "Inventory", icon: Package, adminOnly: true },
  { id: "notifications", label: "Notifications", icon: Bell, adminOnly: true },
  { id: "tracking", label: "Location Tracking", icon: MapPinned, adminOnly: true },
  { id: "appearance", label: "Appearance", icon: Palette, adminOnly: true },
  { id: "audit", label: "Audit Logs", icon: ScrollText, adminOnly: true },
  { id: "system", label: "System", icon: SettingsIcon, adminOnly: true },
] as const;

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = searchParams.get("tab") ?? "profile";
  const [active, setActive] = useState(initial);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t && t !== active) setActive(t);
  }, [searchParams, active]);

  const select = (id: string) => {
    setActive(id);
    setSearchParams({ tab: id }, { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account and system configuration."
        breadcrumbs={[{ label: "Administration" }, { label: "Settings" }]}
      />

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card>
          <CardContent className="p-2">
            <nav className="flex flex-col gap-1" aria-label="Settings sections">
              {SECTIONS.map((s) => {
                const Icon = s.icon;
                const isActive = active === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => select(s.id)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-primary-light text-primary-dark font-medium"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </nav>
          </CardContent>
        </Card>

        <div className="min-w-0">
          {active === "profile" && <ProfileSection />}
          {active === "security" && <SecuritySection />}
          {active === "general" && <GeneralSection />}
          {active === "booking" && <BookingSection />}
          {active === "inventory" && <InventorySection />}
          {active === "notifications" && <NotificationsSection />}
          {active === "tracking" && <TrackingSection />}
          {active === "appearance" && <AppearanceSection />}
          {active === "audit" && <AuditLogsSection />}
          {active === "system" && <SystemSection />}
        </div>
      </div>
    </div>
  );
}