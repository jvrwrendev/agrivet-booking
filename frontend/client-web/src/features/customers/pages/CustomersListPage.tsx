import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, MapPin, MoreHorizontal, Phone } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getStatusVariant, humanize } from "@/lib/status";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Customer } from "@/types/customer";
import { useCustomersStore } from "../hooks/useCustomersStore";
import { CustomerDetailDialog } from "../components/CustomerDetailDialog";
import { formatCurrency, formatDate, initials } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";

export function CustomersListPage() {
  const { can } = usePermissions();
  const { customers, toggleStatus, loading, error, refresh } = useCustomersStore();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [statusTarget, setStatusTarget] = useState<Customer | null>(null);
  const [viewing, setViewing] = useState<Customer | null>(null);

  useEffect(() => {
    const id = searchParams.get("view");
    if (!id) return;
    const found = customers.find((c) => c.id === id);
    if (found) setViewing(found);
  }, [searchParams, customers]);

  const filtered = useMemo(
    () =>
      customers.filter((c) => {
        if (statusFilter !== "all" && c.status !== statusFilter) return false;
        return true;
      }),
    [customers, statusFilter]
  );

  const columns: DataTableColumn<Customer>[] = [
    {
      id: "fullName",
      header: "Customer",
      cell: (c) => (
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{initials(c.fullName)}</AvatarFallback>
          </Avatar>
          <div>
            <button
              type="button"
              onClick={() => setViewing(c)}
              className="text-left text-sm font-medium hover:text-primary-dark"
            >
              {c.fullName}
            </button>
            <div className="text-xs text-muted-foreground">
              {c.contactNumber || "No contact number"}
            </div>
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "fullName",
    },
    {
      id: "contact",
      header: "Contact",
      cell: (c) => (
        <div className="flex items-center gap-1.5 text-xs">
          <Phone className="h-3 w-3 text-muted-foreground" />
          {c.contactNumber || "—"}
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "agent",
      header: "Assigned Agent",
      cell: (c) => (
        <Link
          to={`/agents?view=${c.assignedAgentId}`}
          className="text-sm text-primary-dark hover:underline"
        >
          {c.assignedAgentName || "Unassigned"}
        </Link>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "address",
      header: "Address",
      cell: (c) => (
        <div className="flex items-center gap-1.5 text-xs">
          <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" />
          <span className="line-clamp-2 max-w-[220px]">{c.address || "—"}</span>
        </div>
      ),
      className: "hidden xl:table-cell",
    },
    {
      id: "bookings",
      header: "Bookings",
      cell: (c) => (
        <div className="text-sm">
          <div className="font-medium">{c.totalBookings}</div>
          <div className="text-xs text-muted-foreground">
            {formatCurrency(c.totalPurchases)}
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "totalBookings",
    },
    {
      id: "status",
      header: "Status",
      cell: (c) => (
        <StatusBadge
          variant={getStatusVariant(c.status)}
          label={humanize(c.status)}
        />
      ),
    },
    {
      id: "registered",
      header: "Registered",
      cell: (c) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(c.registeredDate)}
        </span>
      ),
      sortable: true,
      sortKey: "registeredDate",
      className: "hidden md:table-cell",
    },
    {
      id: "actions",
      header: "",
      className: "w-12",
      cell: (c) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label={`Actions for ${c.fullName}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setViewing(c)}>
              <Eye className="h-4 w-4" />
              View details
            </DropdownMenuItem>
            {can("customers.manage") && (
              <DropdownMenuItem onSelect={() => setStatusTarget(c)}>
                {c.status === "active" ? "Deactivate" : "Activate"}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage your customer records and their purchase history."
        breadcrumbs={[{ label: "People" }, { label: "Customers" }]}

      />

      <DataTable<Customer>
        data={filtered}
        columns={columns}
        searchPlaceholder="Search customers..."
        searchKeys={["fullName", "contactNumber", "address", "assignedAgentName"]}
        rowKey={(c) => c.id}
        loading={loading}
        error={error}
        onRetry={refresh}
        toolbar={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filter by status" className="h-10 w-full sm:w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <CustomerDetailDialog
        customer={viewing}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
      />

      <ConfirmDialog
        open={!!statusTarget}
        onOpenChange={(o) => !o && setStatusTarget(null)}
        title={
          statusTarget?.status === "active"
            ? "Deactivate this customer?"
            : "Activate this customer?"
        }
        description={
          statusTarget?.status === "active"
            ? `${statusTarget.fullName} will no longer be able to sign in or place bookings.`
            : `${statusTarget?.fullName ?? "This customer"} will be able to sign in and place bookings again.`
        }
        confirmText={
          statusTarget?.status === "active" ? "Deactivate" : "Activate"
        }
        destructive={statusTarget?.status === "active"}
        onConfirm={async () => {
          if (!statusTarget) return;
          const target = statusTarget;
          setStatusTarget(null);
          await toggleStatus(
            target.id,
            target.status === "active" ? "inactive" : "active"
          );
        }}
      />
    </div>
  );
}
