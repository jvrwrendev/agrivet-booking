import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Eye, Mail, MoreHorizontal, Phone, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { getStatusVariant, humanize } from "@/lib/status";

import type { Branch } from "@/types/branch";
import { useBranchesStore } from "../hooks/useBranchesStore";
import { BranchDetailDialog } from "../components/BranchDetailDialog";
import { formatNumber } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";

export function BranchesListPage() {
  const { can } = usePermissions();
  const { branches, loading, error, refresh, deleteBranch } = useBranchesStore();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewing, setViewing] = useState<Branch | null>(null);
  const [deleting, setDeleting] = useState<Branch | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  useEffect(() => {
    const id = searchParams.get("view");
    if (!id) return;
    const found = branches.find((b) => b.id === id);
    if (found) setViewing(found);
  }, [searchParams, branches]);

  const filtered = useMemo(
    () =>
      branches.filter((b) => {
        if (statusFilter !== "all" && b.status !== statusFilter) return false;
        return true;
      }),
    [branches, statusFilter]
  );

  const columns: DataTableColumn<Branch>[] = [
    {
      id: "name",
      header: "Branch",
      cell: (b) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary-dark">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <button
              type="button"
              onClick={() => setViewing(b)}
              className="text-left text-sm font-medium hover:text-primary-dark"
            >
              {b.name}
            </button>
            <div className="font-mono text-xs text-muted-foreground">
              {b.code}
            </div>
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "name",
    },
    {
      id: "manager",
      header: "Manager",
      cell: (b) => (
        <div>
          <div className="text-sm">{b.manager || "—"}</div>
          <div className="text-xs text-muted-foreground">{b.email}</div>
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "contact",
      header: "Contact",
      cell: (b) => (
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 text-muted-foreground" />
            {b.contactNumber}
          </div>
          <div className="flex items-center gap-1.5">
            <Mail className="h-3 w-3 text-muted-foreground" />
            <span className="truncate">{b.email}</span>
          </div>
        </div>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "stats",
      header: "Stats",
      cell: (b) => (
        <div className="text-sm">
          <div className="font-medium">{formatNumber(b.totalStock)} units</div>
          <div className="text-xs text-muted-foreground">
            {b.totalProducts} products
          </div>
        </div>
      ),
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
      id: "actions",
      header: "",
      className: "w-12",
      cell: (b) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label={`Actions for ${b.name}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setViewing(b)}>
              <Eye className="h-4 w-4" />
              View details
            </DropdownMenuItem>
            {can("branches.manage") && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => setDeleting(b)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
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
        title="Branches"
        description="Branches across the Philippines and their locations."
        breadcrumbs={[{ label: "People" }, { label: "Branches" }]}
      />

      <DataTable<Branch>
        data={filtered}
        columns={columns}
        searchPlaceholder="Search branches..."
        searchKeys={["name", "code", "manager", "address", "email"]}
        rowKey={(b) => b.id}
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

      <BranchDetailDialog
        branch={viewing}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete branch"
        description={
          deleting
            ? `Delete ${deleting.name}? This will permanently delete the branch and its associated inventory records, inventory transactions, bookings, and branch orders. This action cannot be undone.`
            : undefined
        }
        confirmText={deletePending ? "Deleting..." : "Delete"}
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          setDeletePending(true);
          try {
            await deleteBranch(deleting.id);
            setDeleting(null);
          } catch {
            // Store surfaces the error.
          } finally {
            setDeletePending(false);
          }
        }}
      />
    </div>
  );
}
