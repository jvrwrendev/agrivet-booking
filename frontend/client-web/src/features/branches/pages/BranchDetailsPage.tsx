import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Building2, CircleDollarSign, Pencil, ShoppingCart, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { DescriptionList } from "@/components/common/DescriptionList";
import { NotFound } from "@/components/common/NotFound";
import { StatusBadge } from "@/components/common/StatusBadge";
import { BookingRecordsTable, InventoryTransactionsTable } from "@/components/common/related-records";
import {
  EntityActionsMenu,
  EntityBackButton,
  EntityDetailSkeleton,
  EntityDetailTabs,
  EntityInfoCard,
  EntityPageHeader,
  EntityStatsGrid,
  useEntityTab,
} from "@/components/common/entity-detail";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { usePermissions } from "@/hooks/usePermissions";
import { getStatusVariant, humanize } from "@/lib/status";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Booking } from "@/types/booking";
import type { InventoryTransaction } from "@/types/inventory";
import { listBookings } from "@/features/bookings/services/bookings.service";
import { listInventoryTransactions, toInventoryTransaction } from "@/features/inventory/services/inventory.service";
import { useBranchesStore } from "../hooks/useBranchesStore";
import { BranchEditDialog } from "../components/BranchEditDialog";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "bookings", label: "Bookings" },
  { id: "transactions", label: "Transactions" },
];

export function BranchDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const { getBranch, loading, deleteBranch } = useBranchesStore();
  const [tab, setTab] = useEntityTab("overview", TABS.map((t) => t.id));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [summary, setSummary] = useState({ total: 0, completedAmount: 0 });
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

  const branch = id ? getBranch(id) : undefined;

  const loadBookings = useCallback(async () => {
    if (!id) return;
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const result = await listBookings({ branchId: id, pageSize: 100, sortBy: "createdAt", sortOrder: "desc" });
      setBookings(result.bookings);
      setSummary(result.summary);
    } catch {
      setBookingsError("Could not load branch bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }, [id]);

  const loadTransactions = useCallback(async () => {
    if (!id) return;
    setTransactionsLoading(true);
    setTransactionsError(null);
    try {
      const result = await listInventoryTransactions({ branchId: id, pageSize: 100 });
      setTransactions(result.transactions.map(toInventoryTransaction));
    } catch {
      setTransactionsError("Could not load branch transactions.");
    } finally {
      setTransactionsLoading(false);
    }
  }, [id]);

  useEffect(() => { void loadBookings(); void loadTransactions(); }, [loadBookings, loadTransactions]);

  if (loading && !branch) return <EntityDetailSkeleton />;
  if (!branch) return <NotFound title="Branch not found" backHref="/branches" />;

  return (
    <div className="space-y-6">
      <EntityBackButton href="/branches" label="Back to branches" />
      <EntityPageHeader
        icon={<Building2 className="h-7 w-7" aria-hidden />}
        title={branch.name}
        subtitle={`${branch.code} · ${branch.manager || "No manager assigned"}`}
        badge={<StatusBadge variant={getStatusVariant(branch.status)} label={humanize(branch.status)} />}
        breadcrumbs={[{ label: "People" }, { label: "Branches", href: "/branches" }, { label: branch.name }]}
        actions={can("branches.manage") ? (
          <EntityActionsMenu>
            <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(true)}><Trash2 className="h-4 w-4" />Delete</DropdownMenuItem>
          </EntityActionsMenu>
        ) : undefined}
      />

      <EntityStatsGrid loading={bookingsLoading} stats={[
        { label: "Total Bookings", value: summary.total, icon: <ShoppingCart className="h-5 w-5" /> },
        { label: "Total Revenue", value: formatCurrency(summary.completedAmount), icon: <CircleDollarSign className="h-5 w-5" />, hint: "Completed bookings" },
      ]} />

      <EntityDetailTabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
          <EntityInfoCard title="Branch information">
            <DescriptionList columns={2} items={[
              { label: "Branch name", value: branch.name },
              { label: "Branch code", value: branch.code },
              { label: "Manager", value: branch.manager || "—" },
              { label: "Email", value: branch.email || "—" },
              { label: "Contact number", value: branch.contactNumber || "—" },
              { label: "Operational status", value: humanize(branch.status) },
              { label: "Complete address", value: branch.address || "—" },
              { label: "Established", value: formatDate(branch.createdAt) },
            ]} />
          </EntityInfoCard>
          <EntityInfoCard title="Inventory overview">
            <DescriptionList columns={1} items={[
              { label: "Products", value: branch.totalProducts },
              { label: "Stock units", value: branch.totalStock },
              { label: "Transactions loaded", value: transactions.length },
            ]} />
          </EntityInfoCard>
        </div>
      )}
      {tab === "bookings" && <BookingRecordsTable bookings={bookings} loading={bookingsLoading} error={bookingsError} onRetry={loadBookings} showCustomer showAgent />}
      {tab === "transactions" && <InventoryTransactionsTable transactions={transactions} loading={transactionsLoading} error={transactionsError} onRetry={loadTransactions} />}

      <BranchEditDialog branch={editing ? branch : null} onOpenChange={setEditing} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete branch"
        description={`Delete ${branch.name}? This permanently deletes associated inventory, transactions, bookings, and branch orders.`}
        confirmText={deletePending ? "Deleting..." : "Delete"}
        destructive
        onConfirm={async () => {
          setDeletePending(true);
          try { await deleteBranch(branch.id); navigate("/branches"); } catch { /* Store surfaces error. */ } finally { setDeletePending(false); }
        }}
      />
    </div>
  );
}