import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Edit,
  Eye,
  MapPin,
  MoreHorizontal,
  Phone,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { TypedConfirmDialog } from "@/components/common/TypedConfirmDialog";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { getStatusVariant, humanize } from "@/lib/status";

import { usePermissions } from "@/hooks/usePermissions";
import type { Supplier } from "@/types/supplier";
import { useSuppliersStore } from "../hooks/useSuppliersStore";
import { SupplierAddDialog } from "../components/SupplierAddDialog";
import { bulkDeleteSuppliers } from "../services/suppliers.service";

export function SuppliersListPage() {
  const { can } = usePermissions();
  const isSuperAdmin = can("suppliers.delete") && can("suppliers.create") && can("suppliers.update");
  const {
    suppliers,
    total,
    page,
    pageSize,
    loading,
    error,
    filters,
    setSearch,
    setStatusFilter,
    setPage,
    setPageSize,
    refresh,
    removeSupplier,
    addSupplier,
  } = useSuppliersStore();

  const [deleting, setDeleting] = useState<Supplier | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [viewing, setViewing] = useState<Supplier | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<"selected" | "all">("selected");
  const [deletingBulk, setDeletingBulk] = useState(false);

  const pageIds = suppliers.map((s) => s.id);
  const allOnPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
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
    setDeletingBulk(true);
    try {
      const res = await bulkDeleteSuppliers(
        deleteMode === "all" ? { all: true } : { ids: Array.from(selectedIds) },
      );
      toast.success(res.message || "Suppliers deleted");
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
      await refresh();
    } catch (e) {
      toast.error("Delete failed", {
        description: e instanceof Error ? e.message : "Could not delete suppliers.",
      });
    } finally {
      setDeletingBulk(false);
    }
  };

  const columns: DataTableColumn<Supplier>[] = [
    ...(isSuperAdmin
      ? [
          {
            id: "select",
            header: (
              <Checkbox
                checked={allOnPageSelected ? true : someOnPageSelected ? "indeterminate" : false}
                onCheckedChange={(checked) => toggleAllOnPage(Boolean(checked))}
                aria-label="Select all suppliers on this page"
              />
            ),
            cell: (supplier: Supplier) => (
              <Checkbox
                checked={selectedIds.has(supplier.id)}
                onCheckedChange={(checked) => toggleOne(supplier.id, Boolean(checked))}
                aria-label={`Select ${supplier.name}`}
              />
            ),
            className: "w-10",
          },
        ]
      : []),
    {
      id: "name",
      header: "Supplier",
      cell: (supplier) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary-dark">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{supplier.name}</div>
            <div className="truncate text-xs text-muted-foreground">
              {supplier.address || "No address on file"}
            </div>
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "name",
    },
    {
      id: "contact",
      header: "Contact person",
      cell: (supplier) => (
        <div className="flex items-center gap-1.5 text-sm">
          {supplier.contactName ? (
            <>
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="truncate">{supplier.contactName}</span>
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "phone",
      header: "Contact number",
      cell: (supplier) => (
        <div className="flex items-center gap-1.5 text-sm">
          {supplier.contactNumber ? (
            <>
              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="truncate">{supplier.contactNumber}</span>
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "products",
      header: "Products",
      cell: (supplier) => (
        <Link
          to={`/products?search=${encodeURIComponent(supplier.name)}`}
          className="text-sm font-medium hover:text-primary-dark"
        >
          {supplier.productCount}
        </Link>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (supplier) => (
        <StatusBadge
          variant={getStatusVariant(supplier.status)}
          label={humanize(supplier.status)}
        />
      ),
    },
    {
      id: "actions",
      header: "",
      className: "w-12",
      cell: (supplier) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label={`Actions for ${supplier.name}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setViewing(supplier)}>
              <Eye className="h-4 w-4" />
              View details
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={`/products?search=${encodeURIComponent(supplier.name)}`}>
                <Building2 className="h-4 w-4" />
                View products
              </Link>
            </DropdownMenuItem>
            {can("suppliers.update") && (
              <DropdownMenuItem asChild>
                <Link to={`/suppliers/${supplier.id}/edit`}>
                  <Edit className="h-4 w-4" />
                  Edit supplier
                </Link>
              </DropdownMenuItem>
            )}
            {can("suppliers.delete") && (
              <DropdownMenuItem
                className="text-destructive"
                onSelect={() => setDeleting(supplier)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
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
        title="Suppliers"
        description="Manage the suppliers that products can be linked to."
        breadcrumbs={[{ label: "Operations" }, { label: "Suppliers" }]}
        actions={
          <div className="flex items-center gap-2">
            {isSuperAdmin && selectedIds.size > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => openDelete("selected")}
              >
                <Trash2 className="h-4 w-4" />
                Delete {selectedIds.size} Selected
              </Button>
            )}
            {isSuperAdmin && total > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openDelete("all")}
              >
                <Trash2 className="h-4 w-4" />
                Delete All
              </Button>
            )}
            {can("suppliers.create") && (
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Supplier
              </Button>
            )}
          </div>
        }
      />

      <DataTable<Supplier>
        data={suppliers}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={() => void refresh()}
        searchPlaceholder="Search suppliers by name, contact person, or phone..."
        rowKey={(supplier) => supplier.id}
        onRowClick={(supplier) => setViewing(supplier)}
        serverMode={{
          search: filters.search,
          onSearchChange: setSearch,
          page,
          pageSize,
          total,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        }}
        emptyState={
          <EmptyState
            title={filters.search || filters.status !== "all"
              ? "No suppliers match your filters"
              : "No suppliers yet"}
            description={filters.search || filters.status !== "all"
              ? "Try a different search term or clear the filters."
              : "Add your first supplier so products can be linked to it."}
          />
        }
        toolbar={
          <Select value={filters.status} onValueChange={setStatusFilter}>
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

      <SupplierAddDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSubmit={addSupplier}
      />

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Supplier Details</DialogTitle>
            <DialogDescription>Supplier information and contact details.</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary-dark">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-foreground">{viewing.name}</p>
                  <StatusBadge variant={getStatusVariant(viewing.status)} label={humanize(viewing.status)} />
                </div>
              </div>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact Person</p>
                  <p className="flex items-center gap-2 text-foreground"><User className="h-4 w-4 text-muted-foreground" />{viewing.contactName || "—"}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact Number</p>
                  <p className="flex items-center gap-2 text-foreground"><Phone className="h-4 w-4 text-muted-foreground" />{viewing.contactNumber || "—"}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Products</p>
                  <p className="text-foreground">{viewing.productCount}</p>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Address</p>
                  <p className="flex items-start gap-2 text-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{viewing.address || "—"}</p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" asChild>
                  <Link to={`/products?search=${encodeURIComponent(viewing.name)}`}>View products</Link>
                </Button>
                {can("suppliers.update") && (
                  <Button asChild>
                    <Link to={`/suppliers/${viewing.id}/edit`}>Edit supplier</Link>
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TypedConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={deleteMode === "all" ? "Delete all suppliers?" : `Delete ${selectedIds.size} selected supplier(s)?`}
        description={
          deleteMode === "all"
            ? "This will permanently delete all suppliers. Products linked to them will become unassigned."
            : "This will permanently delete the selected suppliers. Products linked to them will become unassigned."
        }
        confirmationText="confirm delete"
        confirmLabel={deleteMode === "all" ? "Delete All" : "Delete Selected"}
        loading={deletingBulk}
        onConfirm={handleBulkDelete}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete supplier"
        description={
          deleting
            ? `${deleting.name} will be removed. Products linked to it will become unassigned and keep their other details.`
            : ""
        }
        confirmText="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          const id = deleting.id;
          setDeleting(null);
          await removeSupplier(id).catch(() => {});
        }}
      />
    </div>
  );
}
