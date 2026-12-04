import {
  LayoutDashboard,
  Archive,
  Boxes,
  Package,
  Tags,
  Users as UsersIcon,
  UserCog,
  MapPinned,
  Building2,
  FileBarChart,
  History,
  Settings,
  ShieldCheck,
  ClipboardList,
  KeyRound,
  Radio,
} from "lucide-react";

import type { Permission } from "@/lib/permissions";

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
  end?: boolean;
  /**
   * Paths that must not activate this item, even though they are nested under
   * its `href`. Used when a sub-route has its own dedicated nav entry.
   */
  excludePaths?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        permission: "dashboard.view",
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        title: "Orders",
        href: "/orders",
        icon: ClipboardList,
        permission: "bookings.process",
        end: true,
      },
      {
        title: "Live Tracking",
        href: "/tracking",
        icon: Radio,
        permission: "bookings.view",
        end: true,
      },
      {
        title: "Inventory",
        href: "/inventory",
        icon: Boxes,
        permission: "inventory.view",
      },
      {
        title: "Products",
        href: "/products",
        icon: Package,
        permission: "products.view",
      },
      {
        title: "Categories",
        href: "/categories",
        icon: Tags,
        permission: "categories.view",
      },
      {
        title: "Suppliers",
        href: "/suppliers",
        icon: Building2,
        permission: "suppliers.view",
      },
      {
        title: "Archive",
        href: "/bookings",
        icon: Archive,
        permission: "bookings.view",
        end: true,
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        title: "Customers",
        href: "/customers",
        icon: UsersIcon,
        permission: "customers.view",
      },
      {
        title: "Agents",
        href: "/agents",
        icon: UserCog,
        permission: "agents.view",
        // Location Tracking is its own nav entry, so it must not light this up.
        excludePaths: ["/agents/location"],
      },
      {
        title: "Location Tracking",
        href: "/agents/location",
        icon: MapPinned,
        permission: "agents.view",
        end: true,
      },
      {
        title: "Branches",
        href: "/branches",
        icon: Building2,
        permission: "branches.view",
      },
    ],
  },
  {
    label: "Analytics",
    items: [
      {
        title: "Analytics & Reports",
        href: "/reports",
        icon: FileBarChart,
        permission: "reports.view",
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        title: "Users",
        href: "/users",
        icon: ShieldCheck,
        permission: "users.view",
      },
      {
        title: "Roles & Permissions",
        href: "/roles",
        icon: KeyRound,
        permission: "roles.view",
      },
      {
        title: "Audit Logs",
        href: "/audit-logs",
        icon: History,
        permission: "audit_logs.view",
      },
      {
        title: "Settings",
        href: "/settings",
        icon: Settings,
        permission: "settings.manage",
      },
    ],
  },
];
