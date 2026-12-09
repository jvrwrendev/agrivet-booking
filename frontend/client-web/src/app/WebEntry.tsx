import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";

import { AppLayout } from "@/components/layout/AppLayout";

import { CategoriesProvider } from "@/features/categories/hooks/useCategoriesStore";
import { ProductsProvider } from "@/features/products/hooks/useProductsStore";
import { InventoryProvider } from "@/features/inventory/hooks/useInventoryStore";
import { BookingsProvider } from "@/features/bookings/hooks/useBookingsStore";
import { BranchOrdersProvider } from "@/features/branch-orders/hooks/useBranchOrdersStore";
import { AgentsProvider } from "@/features/agents/hooks/useAgentsStore";
import { BranchesProvider } from "@/features/branches/hooks/useBranchesStore";
import { CustomersProvider } from "@/features/customers/hooks/useCustomersStore";
import { UsersProvider } from "@/features/users/hooks/useUsersStore";
import { RoleNotSupportedPage } from "@/features/auth/pages/RoleNotSupportedPage";

/**
 * Entry point for the authenticated web console.
 *
 * Agent and branch accounts are valid API users, but this console only ships
 * administrative modules. Rendering their access notice before mounting the
 * admin data providers prevents a burst of guaranteed 403 requests.
 */
export function WebEntry() {
  const { user } = useAuth();
  const { isAdminRole } = usePermissions();

  if (!user) return null; // ProtectedRoute owns the loading/auth redirect.
  if (!isAdminRole) return <RoleNotSupportedPage />;

  return (
    <CategoriesProvider>
      <ProductsProvider>
        <InventoryProvider>
          <BookingsProvider>
            <BranchOrdersProvider>
              <AgentsProvider>
                <BranchesProvider>
                  <CustomersProvider>
                    <UsersProvider>
                      <AppLayout />
                    </UsersProvider>
                  </CustomersProvider>
                </BranchesProvider>
              </AgentsProvider>
            </BranchOrdersProvider>
          </BookingsProvider>
        </InventoryProvider>
      </ProductsProvider>
    </CategoriesProvider>
  );
}
