import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Filter, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { AssignedAdminCell } from "@/components/common/AssignedAdminCell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TypedConfirmDialog } from "@/components/common/TypedConfirmDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useBranchOrderList } from "@/features/branch-orders/hooks/useBranchOrderList";
import { bulkDeleteBranchOrders } from "@/features/branch-orders/services/branch-orders.service";
import { getStatusVariant, humanize } from "@/lib/status";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { BranchOrder } from "@/types/branch-order";
import { usePermissions } from "@/hooks/usePermissions";
import { useBookingLookups } from "../hooks/useBookingLookups";

export function CompletedBranchOrdersTable() {
  const { isSuperAdmin } = usePermissions();
  const { branches } = useBookingLookups();
  const [branchFilter, setBranchFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<"selected" | "all">("selected");
  const [deleting, setDeleting] = useState(false);
  const {
    branchOrders,
    total,
    loading,
    error,
    refresh,
    searchInput,
    setSearchInput,
    page,
    setPage,
    pageSize,
    setPageSize,
  } = useBranchOrderList(
    { status: "completed", branchId: branchFilter },
    10,
  );

  const pageIds = branchOrders.map((o) => o.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const someOnPageSelected = pageIds.some((id) => selectedIds.has(id));
  const toggleOne = (id: string, checked: boolean) => setSelectedIds((prev) => { const next = new Set(prev); if (checked) next.add(id); else next.delete(id); return next; });
  const toggleAllOnPage = (checked: boolean) => setSelectedIds((prev) => { const next = new Set(prev); for (const id of pageIds) { if (checked) next.add(id); else next.delete(id); } return next; });
  const openDelete = (mode: "selected" | "all") => { setDeleteMode(mode); setDeleteDialogOpen(true); };
  const handleBulkDelete = async () => {
    setDeleting(true);
    try {
      const res = await bulkDeleteBranchOrders(deleteMode === "all" ? { all: true } : { ids: Array.from(selectedIds) });
      toast.success(res.message || "Branch orders deleted");
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
      refresh();
    } catch (e) {
      toast.error("Delete failed", { description: e instanceof Error ? e.message : "Could not delete branch orders." });
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<BranchOrder>[] = [
    ...(isSuperAdmin
      ? [
          {
            id: "select",
            header: (
              <Checkbox
                checked={allOnPageSelected ? true : someOnPageSelected ? "indeterminate" : false}
                onCheckedChange={(v) => toggleAllOnPage(v === true)}
                aria-label="Select all branch orders on page"
              />
            ),
            cell: (o: BranchOrder) => (
              <Checkbox
                checked={selectedIds.has(o.id)}
                onCheckedChange={(v) => toggleOne(o.id, v === true)}
                aria-label={`Select order ${o.reference}`}
                onClick={(e) => e.stopPropagation()}
              />
            ),
            className: "w-10",
          } as DataTableColumn<BranchOrder>,
        ]
      : []),
    {
      id: "reference",
      header: "Order No.",
      cell: (o) => (
        <Link
          to={`/branch-orders/${o.id}`}
          className="font-mono text-xs font-medium hover:text-primary-dark"
        >
          {o.reference}
        </Link>
      ),
      sortable: true,
      sortKey: "reference",
    },
    {
      id: "branch",
      header: "Branch",
      cell: (o) => <span className="text-sm">{o.branchName}</span>,
      sortable: true,
      sortKey: "branchName",
    },
    {
      id: "items",
      header: "Items",
      cell: (o) => <span className="text-sm font-medium">{o.items.length}</span>,
      className: "text-right",
    },
    {
      id: "amount",
      header: "Total Amount",
      cell: (o) => (
        <span className="font-medium">{formatCurrency(o.totalAmount)}</span>
      ),
      sortable: true,
      sortKey: "totalAmount",
    },
    {
      id: "status",
      header: "Status",
      cell: (o) => (
        <StatusBadge
          variant={getStatusVariant(o.status)}
          label={humanize(o.status)}
        />
      ),
    },
    {
      id: "date",
      header: "Order Date",
      cell: (o) => <span className="text-sm">{formatDate(o.orderDate)}</span>,
      sortable: true,
      sortKey: "orderDate",
      className: "hidden md:table-cell",
    },
    {
      id: "assigned",
      header: "Assigned Admin",
      cell: (o) => (
        <AssignedAdminCell
          adminId={o.assignedAdminId}
          adminName={o.assignedAdminName}
        />
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "actions",
      header: "Action",
      className: "w-16 text-center",
      cell: (o) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label={`Actions for ${o.reference}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to={`/branch-orders/${o.id}`}>
                <Eye className="h-4 w-4" />
                View
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <DataTable<BranchOrder>
        data={branchOrders}
        columns={columns}
        searchPlaceholder="Search by order no., branch..."
        rowKey={(o) => o.id}
        loading={loading}
        error={error}
        onRetry={refresh}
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
              <Button variant="destructive" size="sm" onClick={() => openDelete("all")}>
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete All
              </Button>
            </div>
          ) : undefined
        }
        serverMode={{
          search: searchInput,
          onSearchChange: setSearchInput,
          page,
          pageSize,
          total,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
        toolbar={
          <>
            <Filter className="hidden h-4 w-4 text-muted-foreground sm:block" />
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger
                aria-label="Filter completed branch orders by branch"
                className="h-10 w-full sm:w-[170px]"
              >
                <SelectValue placeholder="Branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All branches</SelectItem>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      />
      <TypedConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={deleteMode === "all" ? "Delete all branch orders?" : `Delete ${selectedIds.size} selected branch order(s)?`}
        description={
          deleteMode === "all"
            ? "This will permanently delete all branch orders. Orders with committed stock that has not been released cannot be deleted."
            : "This will permanently delete the selected branch orders. Orders with committed stock that has not been released cannot be deleted."
        }
        confirmationText="confirm delete"
        confirmLabel={deleteMode === "all" ? "Delete All" : "Delete Selected"}
        loading={deleting}
        onConfirm={handleBulkDelete}
      />
    </>
  );
}
