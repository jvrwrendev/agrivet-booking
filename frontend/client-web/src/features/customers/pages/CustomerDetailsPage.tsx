import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Clock3, Pencil, PhilippinePeso, ShoppingBag, ShoppingCart, XCircle } from "lucide-react";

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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { usePermissions } from "@/hooks/usePermissions";
import { getStatusVariant, humanize } from "@/lib/status";
import { formatCurrency, formatDate, initials } from "@/lib/utils";
import type { Booking } from "@/types/booking";
import type { InventoryTransaction } from "@/types/inventory";
import { ApiError } from "@/lib/api-client";
import { listBookings } from "@/features/bookings/services/bookings.service";
import { listInventoryTransactions, toInventoryTransaction } from "@/features/inventory/services/inventory.service";
import { useRealtimeRefresh } from "@/features/realtime/RealtimeProvider";
import { useCustomersStore } from "../hooks/useCustomersStore";
import { CustomerEditDialog } from "../components/CustomerEditDialog";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "bookings", label: "Booking History" },
  { id: "orders", label: "Order History" },
  { id: "transactions", label: "Transactions" },
];
const EMPTY_SUMMARY = { total: 0, pending: 0, completed: 0, cancelled: 0, totalAmount: 0, completedAmount: 0 };

export function CustomerDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const { getCustomer, loading, toggleStatus } = useCustomersStore();
  const [tab, setTab] = useEntityTab("overview", TABS.map((t) => t.id));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [statusConfirm, setStatusConfirm] = useState(false);
  const [statusPending, setStatusPending] = useState(false);

  const customer = id ? getCustomer(id) : undefined;

  const loadBookings = useCallback(async () => {
    if (!id) return;
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const result = await listBookings({ customerId: id, pageSize: 100, sortBy: "createdAt", sortOrder: "desc" });
      let rows = result.bookings;
      let nextSummary = result.summary;

      // Legacy bookings may have been stored without customerId. Recover only
      // exact name matches (and contact when both sides have one) so one
      // customer's history never leaks into another's.
      if (rows.length === 0 && customer) {
        const fallback = await listBookings({
          search: customer.fullName,
          pageSize: 100,
          sortBy: "createdAt",
          sortOrder: "desc",
        });
        const matches = fallback.bookings.filter(
          (booking) =>
            !booking.customerId &&
            booking.customerName === customer.fullName &&
            (!booking.customerContact ||
              !customer.contactNumber ||
              booking.customerContact === customer.contactNumber),
        );
        if (matches.length > 0) {
          rows = matches;
          nextSummary = matches.reduce(
            (acc, booking) => {
              acc.total += 1;
              if (booking.status === "completed") {
                acc.completed += 1;
                acc.completedAmount += booking.totalAmount;
              } else if (booking.status === "cancelled" || booking.status === "rejected") {
                acc.cancelled += 1;
              } else {
                acc.pending += 1;
              }
              acc.totalAmount += booking.totalAmount;
              return acc;
            },
            { total: 0, pending: 0, completed: 0, cancelled: 0, totalAmount: 0, completedAmount: 0 },
          );
        }
      }

      setBookings(rows);
      setSummary(nextSummary);
    } catch (err) {
      setBookingsError(
        err instanceof ApiError
          ? err.message
          : "Could not load customer bookings.",
      );
    } finally {
      setBookingsLoading(false);
    }
  }, [id, customer]);

  const loadTransactions = useCallback(async () => {
    setTransactionsLoading(true);
    setTransactionsError(null);
    try {
      if (bookings.length === 0) {
        setTransactions([]);
        return;
      }
      const result = await listInventoryTransactions({ referenceType: "booking", referenceIds: bookings.map((b) => b.id), pageSize: 100 });
      setTransactions(result.transactions.map(toInventoryTransaction));
    } catch {
      setTransactionsError("Could not load customer transactions.");
    } finally {
      setTransactionsLoading(false);
    }
  }, [bookings]);

  useEffect(() => { void loadBookings(); }, [loadBookings]);

  useRealtimeRefresh(["bookings", "inventory"], () => {
    void loadBookings();
  });
  useEffect(() => { void loadTransactions(); }, [loadTransactions]);

  if (loading && !customer) return <EntityDetailSkeleton />;
  if (!customer) return <NotFound title="Customer not found" backHref="/customers" />;

  return (
    <div className="space-y-6">
      <EntityBackButton href="/customers" label="Back to customers" />
      <EntityPageHeader
        icon={<Avatar className="h-14 w-14"><AvatarFallback>{initials(customer.fullName)}</AvatarFallback></Avatar>}
        title={customer.fullName}
        subtitle={`${customer.contactNumber || "No contact number"} · Registered ${formatDate(customer.registeredDate)}`}
        badge={<StatusBadge variant={getStatusVariant(customer.status)} label={humanize(customer.status)} />}
        breadcrumbs={[{ label: "People" }, { label: "Customers", href: "/customers" }, { label: customer.fullName }]}
        actions={can("customers.manage") ? (
          <EntityActionsMenu>
            <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setStatusConfirm(true)}>{customer.status === "active" ? "Deactivate" : "Activate"}</DropdownMenuItem>
          </EntityActionsMenu>
        ) : undefined}
      />

      <EntityStatsGrid loading={bookingsLoading} stats={[
        { label: "Total Bookings", value: summary.total, icon: <ShoppingCart className="h-5 w-5" /> },
        { label: "Pending Bookings", value: summary.pending, icon: <Clock3 className="h-5 w-5" /> },
        { label: "Completed Bookings", value: summary.completed, icon: <CheckCircle2 className="h-5 w-5" /> },
        { label: "Cancelled Bookings", value: summary.cancelled, icon: <XCircle className="h-5 w-5" /> },
        { label: "Total Orders", value: summary.total, icon: <ShoppingBag className="h-5 w-5" /> },
        { label: "Total Spending", value: formatCurrency(summary.completedAmount), icon: <PhilippinePeso className="h-5 w-5" />, hint: "Completed bookings" },
      ]} />

      <EntityDetailTabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "overview" && (
        <EntityInfoCard title="Customer information">
          <DescriptionList columns={3} items={[
            { label: "Full name", value: customer.fullName },
            { label: "Contact number", value: customer.contactNumber || "—" },
            { label: "Gender", value: customer.gender || "—" },
            { label: "Address", value: customer.address || "—" },
            { label: "Assigned agent", value: customer.assignedAgentName || "Unassigned" },
            { label: "Registration date", value: formatDate(customer.registeredDate) },
            { label: "Account status", value: humanize(customer.status) },
            { label: "Notes", value: customer.notes || "—" },
          ]} />
        </EntityInfoCard>
      )}
      {tab === "bookings" && <BookingRecordsTable bookings={bookings} loading={bookingsLoading} error={bookingsError} onRetry={loadBookings} showCustomer={false} showAgent />}
      {tab === "orders" && <BookingRecordsTable bookings={bookings.filter((b) => b.status === "completed")} loading={bookingsLoading} error={bookingsError} onRetry={loadBookings} showCustomer={false} showAgent />}
      {tab === "transactions" && <InventoryTransactionsTable transactions={transactions} loading={transactionsLoading} error={transactionsError} onRetry={loadTransactions} />}

      <CustomerEditDialog customer={editing ? customer : null} onOpenChange={setEditing} />
      <ConfirmDialog
        open={statusConfirm}
        onOpenChange={setStatusConfirm}
        title={customer.status === "active" ? "Deactivate customer?" : "Activate customer?"}
        description={customer.status === "active" ? `${customer.fullName} will no longer be able to place bookings.` : `${customer.fullName} will be able to place bookings again.`}
        confirmText={statusPending ? "Updating..." : customer.status === "active" ? "Deactivate" : "Activate"}
        destructive={customer.status === "active"}
        onConfirm={async () => {
          setStatusPending(true);
          try { await toggleStatus(customer.id, customer.status === "active" ? "inactive" : "active"); setStatusConfirm(false); } catch { /* Store surfaces error. */ } finally { setStatusPending(false); }
        }}
      />
    </div>
  );
}