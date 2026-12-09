import { createBrowserRouter } from "react-router-dom";
import { ProtectedRoute, PermissionRoute } from "@/routes/ProtectedRoute";
import { RoleHomeRedirect } from "@/routes/RoleHomeRedirect";
import { WebEntry } from "./WebEntry";

import { LoginPage } from "@/features/auth/pages/LoginPage";
import { DashboardPage } from "@/features/dashboard/pages/DashboardPage";

import { ProductsListPage } from "@/features/products/pages/ProductsListPage";
import { ProductDetailPage } from "@/features/products/pages/ProductDetailPage";

import { CategoriesListPage } from "@/features/categories/pages/CategoriesListPage";

import { SuppliersListPage } from "@/features/suppliers/pages/SuppliersListPage";
import { SupplierEditPage } from "@/features/suppliers/pages/SupplierEditPage";

import { InventoryPage } from "@/features/inventory/pages/InventoryPage";

import { BookingsListPage } from "@/features/bookings/pages/BookingsListPage";
import { BookingDetailPage } from "@/features/bookings/pages/BookingDetailPage";
import { AssignBookingPage } from "@/features/bookings/pages/AssignBookingPage";

import { OrdersPage } from "@/features/orders/pages/OrdersPage";
import { AgentOrderDetailPage } from "@/features/orders/pages/AgentOrderDetailPage";
import { BranchOrderDetailPage as OrdersBranchOrderDetailPage } from "@/features/orders/pages/BranchOrderDetailPage";

import { BranchOrdersListPage } from "@/features/branch-orders/pages/BranchOrdersListPage";
import { BranchOrderDetailPage } from "@/features/branch-orders/pages/BranchOrderDetailPage";

import { CustomersListPage } from "@/features/customers/pages/CustomersListPage";
import { CustomerDetailsPage } from "@/features/customers/pages/CustomerDetailsPage";

import { AgentsListPage } from "@/features/agents/pages/AgentsListPage";
import { AgentDetailsPage } from "@/features/agents/pages/AgentDetailsPage";
import { AgentLocationPage } from "@/features/agents/pages/AgentLocationPage";

import { BranchesListPage } from "@/features/branches/pages/BranchesPages";
import { BranchDetailsPage } from "@/features/branches/pages/BranchDetailsPage";

import { UsersListPage } from "@/features/users/pages/UsersListPage";
import { ReportsPage } from "@/features/reports/pages/ReportsPage";
import { AuditLogsPage } from "@/features/audit-logs/pages/AuditLogsPage";
import { SettingsPage } from "@/features/settings/pages/SettingsPage";
import { NotFound } from "@/components/common/NotFound";
import { NoAccessPage } from "@/features/auth/pages/NoAccessPage";

import { RolesOverviewPage } from "@/features/roles-permissions/pages/RolesOverviewPage";
import { RolePermissionsPage } from "@/features/roles-permissions/pages/RolePermissionsPage";

import { BookingTrackingPage } from "@/features/bookings/pages/BookingTrackingPage";
import { TrackingOverviewPage } from "@/features/orders/pages/TrackingOverviewPage";
import { BranchOrderTrackingPage } from "@/features/orders/pages/BranchOrderTrackingPage";

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <WebEntry />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <RoleHomeRedirect /> },
      { path: "no-access", element: <NoAccessPage /> },
      {
        path: "dashboard",
        element: (
          <PermissionRoute permission="dashboard.view">
            <DashboardPage />
          </PermissionRoute>
        ),
      },
      {
        path: "products",
        element: (
          <PermissionRoute permission="products.view">
            <ProductsListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "products/:id",
        element: (
          <PermissionRoute permission="products.view">
            <ProductDetailPage />
          </PermissionRoute>
        ),
      },
      {
        path: "categories",
        element: (
          <PermissionRoute permission="categories.view">
            <CategoriesListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "suppliers",
        element: (
          <PermissionRoute permission="suppliers.view">
            <SuppliersListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "suppliers/:id/edit",
        element: (
          <PermissionRoute permission="suppliers.update">
            <SupplierEditPage />
          </PermissionRoute>
        ),
      },
      {
        path: "inventory",
        element: (
          <PermissionRoute permission="inventory.view">
            <InventoryPage />
          </PermissionRoute>
        ),
      },
      {
        path: "bookings",
        element: (
          <PermissionRoute permission="bookings.view">
            <BookingsListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "bookings/assign",
        element: (
          <PermissionRoute permission="bookings.assign">
            <AssignBookingPage />
          </PermissionRoute>
        ),
      },
      {
        path: "bookings/track/:id",
        element: (
          <PermissionRoute permission="bookings.view">
            <BookingTrackingPage />
          </PermissionRoute>
        ),
      },
      {
        path: "tracking",
        element: (
          <PermissionRoute permission="bookings.view">
            <TrackingOverviewPage />
          </PermissionRoute>
        ),
      },
      {
        path: "tracking/branch/:id",
        element: (
          <PermissionRoute permission="bookings.view">
            <BranchOrderTrackingPage />
          </PermissionRoute>
        ),
      },
      {
        path: "orders",
        element: (
          <PermissionRoute permission="bookings.process">
            <OrdersPage />
          </PermissionRoute>
        ),
      },
      {
        path: "orders/agent/:id",
        element: (
          <PermissionRoute permission="bookings.process">
            <AgentOrderDetailPage />
          </PermissionRoute>
        ),
      },
      {
        path: "orders/branch/:id",
        element: (
          <PermissionRoute permission="bookings.process">
            <OrdersBranchOrderDetailPage />
          </PermissionRoute>
        ),
      },
      {
        path: "branch-orders",
        element: (
          <PermissionRoute permission="branch_orders.view">
            <BranchOrdersListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "branch-orders/:id",
        element: (
          <PermissionRoute permission="branch_orders.view">
            <BranchOrderDetailPage />
          </PermissionRoute>
        ),
      },
      {
        path: "bookings/:id",
        element: (
          <PermissionRoute permission="bookings.view">
            <BookingDetailPage />
          </PermissionRoute>
        ),
      },
      {
        path: "customers",
        element: (
          <PermissionRoute permission="customers.view">
            <CustomersListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "customers/:id",
        element: (
          <PermissionRoute permission="customers.view">
            <CustomerDetailsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "agents",
        element: (
          <PermissionRoute permission="agents.view">
            <AgentsListPage />
          </PermissionRoute>
        ),
      },
      {
        // Must stay above agents/:id or "location" is captured as an id.
        path: "agents/location",
        element: (
          <PermissionRoute permission="agents.view">
            <AgentLocationPage />
          </PermissionRoute>
        ),
      },
      {
        path: "agents/:id",
        element: (
          <PermissionRoute permission="agents.view">
            <AgentDetailsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "branches",
        element: (
          <PermissionRoute permission="branches.view">
            <BranchesListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "branches/:id",
        element: (
          <PermissionRoute permission="branches.view">
            <BranchDetailsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "users",
        element: (
          <PermissionRoute permission="users.view">
            <UsersListPage />
          </PermissionRoute>
        ),
      },
      {
        path: "reports",
        element: (
          <PermissionRoute permission="reports.view">
            <ReportsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "audit-logs",
        element: (
          <PermissionRoute permission="audit_logs.view">
            <AuditLogsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "settings",
        element: (
          <PermissionRoute permission="settings.manage">
            <SettingsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "roles",
        element: (
          <PermissionRoute permission="roles.view">
            <RolesOverviewPage />
          </PermissionRoute>
        ),
      },
      {
        path: "roles/:roleId",
        element: (
          <PermissionRoute permission="roles.manage">
            <RolePermissionsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "*",
        element: (
          <div className="flex min-h-[40vh] items-center justify-center">
            <NotFound
              backHref="/dashboard"
              backLabel="Back to dashboard"
              className="w-full max-w-md"
            />
          </div>
        ),
      },
    ],
  },
]);