import { Link } from "react-router-dom";

import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getStatusVariant, humanize } from "@/lib/status";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import type { Booking } from "@/types/booking";
import type { Customer } from "@/types/customer";
import type { InventoryTransaction } from "@/types/inventory";

export function BookingRecordsTable({
  bookings,
  loading,
  error,
  onRetry,
  showCustomer = true,
  showAgent = false,
  showBranch = false,
}: {
  bookings: Booking[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showCustomer?: boolean;
  showAgent?: boolean;
  showBranch?: boolean;
}) {
  const columns: DataTableColumn<Booking>[] = [
    {
      id: "reference",
      header: "Booking",
      cell: (b) => (
        <Link to={`/bookings/${b.id}`} className="font-medium text-primary-dark hover:underline">
          {b.reference}
        </Link>
      ),
      sortable: true,
      sortKey: "reference",
    },
    ...(showCustomer
      ? [{ id: "customer", header: "Customer", cell: (b: Booking) => b.customerName, sortable: true, sortKey: "customerName" } satisfies DataTableColumn<Booking>]
      : []),
    ...(showAgent
      ? [{ id: "agent", header: "Agent", cell: (b: Booking) => b.agentName, sortable: true, sortKey: "agentName" } satisfies DataTableColumn<Booking>]
      : []),
    ...(showBranch
      ? [{ id: "branch", header: "Branch", cell: (b: Booking) => b.branchName, sortable: true, sortKey: "branchName" } satisfies DataTableColumn<Booking>]
      : []),
    { id: "date", header: "Date", cell: (b) => formatDate(b.bookingDate), sortable: true, sortKey: "bookingDate" },
    { id: "items", header: "Items", cell: (b) => b.totalQuantity, sortable: true, sortKey: "totalQuantity" },
    { id: "total", header: "Total", cell: (b) => formatCurrency(b.totalAmount), sortable: true, sortKey: "totalAmount" },
    { id: "status", header: "Status", cell: (b) => <StatusBadge variant={getStatusVariant(b.status)} label={humanize(b.status)} /> },
  ];
  return <DataTable data={bookings} columns={columns} rowKey={(b) => b.id} loading={loading} error={error} onRetry={onRetry} searchPlaceholder="Search bookings..." searchKeys={["reference", "customerName", "agentName", "branchName"]} pageSize={10} />;
}

export function CustomerRecordsTable({ customers, loading, error, onRetry }: { customers: Customer[]; loading?: boolean; error?: string | null; onRetry?: () => void }) {
  const columns: DataTableColumn<Customer>[] = [
    { id: "name", header: "Customer", cell: (c) => <Link to={`/customers/${c.id}`} className="font-medium text-primary-dark hover:underline">{c.fullName}</Link>, sortable: true, sortKey: "fullName" },
    { id: "contact", header: "Contact", cell: (c) => c.contactNumber || "—" },
    { id: "address", header: "Address", cell: (c) => <span className="line-clamp-1 max-w-xs">{c.address || "—"}</span> },
    { id: "bookings", header: "Bookings", cell: (c) => c.totalBookings, sortable: true, sortKey: "totalBookings" },
    { id: "purchases", header: "Purchases", cell: (c) => formatCurrency(c.totalPurchases), sortable: true, sortKey: "totalPurchases" },
    { id: "status", header: "Status", cell: (c) => <StatusBadge variant={getStatusVariant(c.status)} label={humanize(c.status)} /> },
  ];
  return <DataTable data={customers} columns={columns} rowKey={(c) => c.id} loading={loading} error={error} onRetry={onRetry} searchPlaceholder="Search customers..." searchKeys={["fullName", "contactNumber", "address"]} pageSize={10} />;
}

export function InventoryTransactionsTable({ transactions, loading, error, onRetry }: { transactions: InventoryTransaction[]; loading?: boolean; error?: string | null; onRetry?: () => void }) {
  const columns: DataTableColumn<InventoryTransaction>[] = [
    { id: "product", header: "Product", cell: (t) => t.productName, sortable: true, sortKey: "productName" },
    { id: "type", header: "Type", cell: (t) => <StatusBadge variant={getStatusVariant(t.type)} label={humanize(t.type)} /> },
    { id: "quantity", header: "Quantity", cell: (t) => <span className="tabular-nums">{t.quantity > 0 ? "+" : ""}{t.quantity}</span>, sortable: true, sortKey: "quantity" },
    { id: "stock", header: "Stock", cell: (t) => `${t.previousStock} → ${t.newStock}` },
    { id: "reason", header: "Reason", cell: (t) => <span className="line-clamp-2 max-w-xs">{t.reason}</span> },
    { id: "performedBy", header: "Performed by", cell: (t) => t.performedBy },
    { id: "date", header: "Date", cell: (t) => formatDateTime(t.date), sortable: true, sortKey: "date" },
  ];
  return <DataTable data={transactions} columns={columns} rowKey={(t) => t.id} loading={loading} error={error} onRetry={onRetry} searchPlaceholder="Search transactions..." searchKeys={["productName", "reason", "performedBy"]} pageSize={10} />;
}