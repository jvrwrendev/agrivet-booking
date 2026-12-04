import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Eye,
  Filter,
  MoreHorizontal,
  Route,
  ShoppingCart,
  Store,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { AssignedAdminCell } from "@/components/common/AssignedAdminCell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TypedConfirmDialog } from "@/components/common/TypedConfirmDialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  getStatusVariant,
  humanize,
  ORDER_STATUS_OPTIONS,
} from "@/lib/status";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { CompletedBranchOrdersTable } from "../components/CompletedBranchOrdersTable";
import { useBookingList } from "../hooks/useBookingList";
import { useBookingLookups } from "../hooks/useBookingLookups";
import { bulkDeleteBookings } from "../services/bookings.service";
import type { Booking } from "@/types/booking";
import { formatCurrency, formatDate } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";

type AssignmentFilter = "all" | "assigned" | "unassigned";

export function BookingsListPage() {
  const { can } = usePermissions();
  const { branches, agents } = useBookingLookups();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");
  const [assignedFilter, setAssignedFilter] =
    useState<AssignmentFilter>("all");

  const canAssign = can("bookings.assign");
  const isSuperAdmin = canAssign;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<"selected" | "all">("selected");
  const [deleting, setDeleting] = useState(false);

  const active = useBookingList(
    {
      status: statusFilter,
      branchId: branchFilter,
      agentId: agentFilter,
      assignment: assignedFilter === "all" ? undefined : assignedFilter,
    },
    10,
  );

  const pageIds = active.bookings.map((b) => b.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const someOnPageSelected = pageIds.some((id) => selectedIds.has(id));

  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  const toggleAllOnPage = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of pageIds) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const openDelete = (mode: "selected" | "all") => {
    setDeleteMode(mode);
    setDeleteDialogOpen(true);
  };

  const handleBulkDelete = async () => {
    setDeleting(true);
    try {
      const res = await bulkDeleteBookings(
        deleteMode === "all" ? { all: true } : { ids: Array.from(selectedIds) },
      );
      toast.success(res.message || "Bookings deleted");
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
      active.refresh();
    } catch (e) {
      toast.error("Delete failed", { description: e instanceof Error ? e.message : "Could not delete bookings." });
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<Booking>[] = [
    ...(isSuperAdmin
      ? [
          {
            id: "select",
            header: (
              <Checkbox
                checked={allOnPageSelected ? true : someOnPageSelected ? "indeterminate" : false}
                onCheckedChange={(v) => toggleAllOnPage(v === true)}
                aria-label="Select all bookings on page"
              />
            ),
            cell: (b: Booking) => (
              <Checkbox
                checked={selectedIds.has(b.id)}
                onCheckedChange={(v) => toggleOne(b.id, v === true)}
                aria-label={`Select booking ${b.reference}`}
                onClick={(e) => e.stopPropagation()}
              />
            ),
            className: "w-10",
          } as DataTableColumn<Booking>,
        ]
      : []),
    {
      id: "reference",
      header: "Booking No.",
      cell: (b) => (
        <Link
          to={`/bookings/${b.id}`}
          className="font-mono text-xs font-medium hover:text-primary-dark"
        >
          {b.reference}
        </Link>
      ),
      sortable: true,
      sortKey: "reference",
    },
    {
      id: "customer",
      header: "Customer",
      cell: (b) => (
        <div className="text-sm font-medium">{b.customerName}</div>
      ),
      sortable: true,
      sortKey: "customerName",
    },
    {
      id: "agent",
      header: "Agent",
      cell: (b) => <span className="text-sm">{b.agentName}</span>,
      sortable: true,
      sortKey: "agentName",
    },
    {
      id: "items",
      header: "Items",
      cell: (b) => <span className="text-sm font-medium">{b.items.length}</span>,
      className: "text-right",
    },
    {
      id: "amount",
      header: "Total Amount",
      cell: (b) => (
        <span className="font-medium">{formatCurrency(b.totalAmount)}</span>
      ),
      sortable: true,
      sortKey: "totalAmount",
    },
    {
      id: "status",
      header: "Status",
      cell: (b) => (
        <StatusBadge
          variant={getStatusVariant(b.status)}
          label={humanize(b.status)}
        />
      ),
    },
    {
      id: "date",
      header: "Booking Date",
      cell: (b) => (
        <div className="text-sm">
          <div>{formatDate(b.bookingDate)}</div>
          <div className="text-xs text-muted-foreground">
            Pickup {formatDate(b.pickupDate)}
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "bookingDate",
      className: "hidden md:table-cell",
    },
    {
      id: "assigned",
      header: "Assigned Admin",
      cell: (b) => (
        <AssignedAdminCell
          adminId={b.assignedAdminId}
          adminName={b.assignedAdminName}
        />
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "actions",
      header: "Action",
      className: "w-16 text-center",
      cell: (b) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label={`Actions for ${b.reference}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to={`/bookings/${b.id}`}>
                <Eye className="h-4 w-4" />
                View
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={`/bookings/track/${b.id}`}>
                <Route className="h-4 w-4" />
                Track
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="View and manage agent orders and branch orders."
        breadcrumbs={[{ label: "Operations" }, { label: "Orders" }]}
      />

      <Tabs defaultValue="bookings" className="space-y-4">
        <TabsList>
          <TabsTrigger value="bookings" className="gap-2">
            <ShoppingCart className="h-4 w-4" aria-hidden />
            Agent Orders
          </TabsTrigger>
          <TabsTrigger value="branch-orders" className="gap-2">
            <Store className="h-4 w-4" aria-hidden />
            Branch Orders
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="space-y-4">
          <DataTable<Booking>
            data={active.bookings}
            columns={columns}
            searchPlaceholder="Search by reference, customer..."
            rowKey={(b) => b.id}
            loading={active.loading}
            error={active.error}
            onRetry={active.refresh}
            globalActions={
              isSuperAdmin ? (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={selectedIds.size === 0}
                    onClick={() => openDelete("selected")}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete Selected ({selectedIds.size})
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => openDelete("all")}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete All
                  </Button>
                </div>
              ) : undefined
            }
            serverMode={{
              search: active.searchInput,
              onSearchChange: active.setSearchInput,
              page: active.page,
              pageSize: active.pageSize,
              total: active.total,
              onPageChange: active.setPage,
              onPageSizeChange: active.setPageSize,
            }}
            toolbar={
              <>
                <Filter className="hidden h-4 w-4 text-muted-foreground sm:block" />
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger aria-label="Filter by status" className="h-10 w-full sm:w-[150px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    {ORDER_STATUS_OPTIONS.filter((option) => option.value !== "all").map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={branchFilter} onValueChange={setBranchFilter}>
                  <SelectTrigger aria-label="Filter by branch" className="h-10 w-full sm:w-[170px]">
                    <SelectValue placeholder="Branch" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All branches</SelectItem>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={agentFilter} onValueChange={setAgentFilter}>
                  <SelectTrigger aria-label="Filter by agent" className="h-10 w-full sm:w-[160px]">
                    <SelectValue placeholder="Agent" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All agents</SelectItem>
                    {agents.filter((agent) => agent.agentId).map((agent) => (
                      <SelectItem key={agent.id} value={agent.agentId ?? agent.id}>{agent.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {isSuperAdmin && (
                  <Select value={assignedFilter} onValueChange={(value) => setAssignedFilter(value as AssignmentFilter)}>
                    <SelectTrigger aria-label="Filter by assignment" className="h-10 w-full sm:w-[160px]">
                      <SelectValue placeholder="Assignment" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All assignments</SelectItem>
                      <SelectItem value="assigned">Assigned</SelectItem>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </>
            }
          />
        </TabsContent>

        <TabsContent value="branch-orders" className="space-y-4">
          <CompletedBranchOrdersTable />
        </TabsContent>
      </Tabs>

      <TypedConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={deleteMode === "all" ? "Delete all agent orders?" : `Delete ${selectedIds.size} selected order(s)?`}
        description={
          deleteMode === "all"
            ? "This will permanently delete all agent orders. Orders with committed stock that has not been released cannot be deleted."
            : "This will permanently delete the selected agent orders. Orders with committed stock that has not been released cannot be deleted."
        }
        confirmationText="confirm delete"
        confirmLabel={deleteMode === "all" ? "Delete All" : "Delete Selected"}
        loading={deleting}
        onConfirm={handleBulkDelete}
      />
    </div>
  );
}
