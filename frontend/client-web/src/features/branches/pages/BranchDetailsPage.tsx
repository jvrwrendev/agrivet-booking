import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Building2, Pencil, PhilippinePeso, ShoppingCart, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { DescriptionList } from "@/components/common/DescriptionList";
import { NotFound } from "@/components/common/NotFound";
import { StatusBadge } from "@/components/common/StatusBadge";
import { BookingRecordsTable, InventoryTransactionsTable } from "@/components/common/related-records";
import {
  EntityBackButton,
  EntityDetailSkeleton,
  EntityDetailTabs,
  EntityInfoCard,
  EntityPageHeader,
  EntityStatsGrid,
  useEntityTab,
} from "@/components/common/entity-detail";
import { AccountApprovalActions } from "@/components/common/AccountApprovalActions";
import { ClickableAvatar } from "@/components/common/ClickableAvatar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { usePermissions } from "@/hooks/usePermissions";
import { getStatusVariant, humanize } from "@/lib/status";
import { formatCurrency, formatDate, initials } from "@/lib/utils";
import type { Booking } from "@/types/booking";
import type { InventoryTransaction } from "@/types/inventory";
import { listBookings } from "@/features/bookings/services/bookings.service";
import { listInventoryTransactions, toInventoryTransaction } from "@/features/inventory/services/inventory.service";
import { useRealtimeRefresh } from "@/features/realtime/RealtimeProvider";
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
  const { getBranch, loading, deleteBranch, updateAccountStatus } = useBranchesStore();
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

  useRealtimeRefresh(["bookings", "inventory"], () => {
    void loadBookings();
    void loadTransactions();
  });

  if (loading && !branch) return <EntityDetailSkeleton />;
  if (!branch) return <NotFound title="Branch not found" backHref="/branches" />;

  return (
    <div className="space-y-6">
      <EntityBackButton href="/branches" label="Back to branches" />
      <EntityPageHeader
        icon={
          <ClickableAvatar
            src={branch.avatar ?? undefined}
            alt={branch.name}
            className="h-14 w-14 rounded-xl"
            fallbackClassName="rounded-xl bg-primary-light text-primary-dark"
            fallback={branch.avatar ? initials(branch.name) : <Building2 className="h-7 w-7" />}
          />
        }
        title={branch.name}
        subtitle={`${branch.code} · ${branch.manager || "No manager assigned"}`}
        badge={<StatusBadge variant={getStatusVariant(branch.accountStatus ?? branch.status)} label={humanize(branch.accountStatus ?? branch.status)} />}
        breadcrumbs={[{ label: "People" }, { label: "Branches", href: "/branches" }, { label: branch.name }]}
        actions={can("branches.manage") ? (
          <AccountApprovalActions
            targetName={branch.name}
            status={branch.accountStatus ?? (branch.status === "active" ? "active" : "inactive")}
            canManage={!!branch.accountId}
            onChangeStatus={(status, reason) => updateAccountStatus(branch, status, reason)}
            extraItems={
              <>
                <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(true)}><Trash2 className="h-4 w-4" />Delete</DropdownMenuItem>
              </>
            }
            inlineApproval
          />
        ) : undefined}
      />

      <EntityStatsGrid loading={bookingsLoading} stats={[
        { label: "Total Bookings", value: summary.total, icon: <ShoppingCart className="h-5 w-5" /> },
        { label: "Total Revenue", value: formatCurrency(summary.completedAmount), icon: <PhilippinePeso className="h-5 w-5" />, hint: "Completed bookings" },
      ]} />

      <EntityDetailTabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "overview" && (
        <EntityInfoCard title="Branch information">
          <DescriptionList columns={2} items={[
            { label: "Branch name", value: branch.name },
            { label: "Branch code", value: branch.code },
            { label: "Manager", value: branch.manager || "—" },
            { label: "Email", value: branch.email || "—" },
            { label: "Contact number", value: branch.contactNumber || "—" },
            { label: "Operational status", value: humanize(branch.status) },
            { label: "Account status", value: branch.accountStatus ? humanize(branch.accountStatus) : "—" },
            { label: "Complete address", value: branch.address || "—" },
            { label: "Established", value: formatDate(branch.createdAt) },
            { label: "Approved at", value: branch.approvedAt ? formatDate(branch.approvedAt) : "—" },
            { label: "Approved by", value: branch.approvedByName || "—" },
            ...(branch.declineReason ? [{ label: "Decline reason", value: branch.declineReason }] : []),
            ...(branch.suspendReason ? [{ label: "Suspension reason", value: branch.suspendReason }] : []),
          ]} />
        </EntityInfoCard>
      )}
      {tab === "bookings" && <BookingRecordsTable bookings={bookings} loading={bookingsLoading} error={bookingsError} onRetry={loadBookings} showCustomer={false} />}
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