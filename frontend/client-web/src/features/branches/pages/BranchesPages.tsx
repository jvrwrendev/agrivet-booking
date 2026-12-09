import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Mail, Phone, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { AccountApprovalActions } from "@/components/common/AccountApprovalActions";
import { ClickableAvatar } from "@/components/common/ClickableAvatar";
import { getStatusVariant, humanize } from "@/lib/status";

import type { Branch } from "@/types/branch";
import { useBranchesStore } from "../hooks/useBranchesStore";
import { formatDate, initials } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";

export function BranchesListPage() {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const { branches, loading, error, refresh, deleteBranch, updateAccountStatus } = useBranchesStore();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleting, setDeleting] = useState<Branch | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const canManage = can("branches.manage");

  const statusOf = (branch: Branch): string =>
    branch.accountStatus ?? branch.status;

  const filtered = useMemo(
    () =>
      branches.filter((b) => {
        if (statusFilter !== "all" && statusOf(b) !== statusFilter) return false;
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
          <ClickableAvatar
            src={b.avatar ?? undefined}
            alt={b.name}
            className="h-8 w-8 rounded-lg"
            fallbackClassName="rounded-lg bg-primary-light text-primary-dark"
            fallback={b.avatar ? initials(b.name) : <Building2 className="h-4 w-4" />}
          />
          <div>
            <Link to={`/branches/${b.id}`} className="text-sm font-medium hover:text-primary-dark">
              {b.name}
            </Link>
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
      id: "status",
      header: "Account status",
      cell: (b) => (
        <StatusBadge
          variant={getStatusVariant(statusOf(b))}
          label={humanize(statusOf(b))}
        />
      ),
    },
    {
      id: "registered",
      header: "Registered",
      cell: (b) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(b.createdAt)}
        </span>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "approved",
      header: "Approved by",
      cell: (b) => {
        const status = statusOf(b);
        const approvalTime = b.approvedAt ?? b.declinedAt ?? b.suspendedAt;
        const fallback =
          status === "pending"
            ? "Pending approval"
            : status === "declined"
              ? "Declined"
              : status === "suspended"
                ? "Suspended"
                : "No approval record";
        return (
          <div className="text-xs">
            {b.approvedByName ? (
              <div className="font-medium text-foreground">{b.approvedByName}</div>
            ) : (
              <div className="text-muted-foreground">{fallback}</div>
            )}
            <div className="text-muted-foreground">
              {approvalTime ? formatDate(approvalTime) : "—"}
            </div>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "",
      className: "w-12",
      cell: (b) => (
        <AccountApprovalActions
          targetName={b.name}
          status={b.accountStatus ?? (b.status === "active" ? "active" : "inactive")}
          canManage={canManage && !!b.accountId}
          onChangeStatus={(status, reason) => updateAccountStatus(b, status, reason)}
          viewHref={`/branches/${b.id}`}
          extraItems={
            canManage ? (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => setDeleting(b)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete
              </DropdownMenuItem>
            ) : null
          }
          inlineApproval
        />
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
        onRowClick={(b) => navigate(`/branches/${b.id}`)}
        toolbar={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filter by status" className="h-10 w-full sm:w-[160px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="declined">Declined</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        }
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
