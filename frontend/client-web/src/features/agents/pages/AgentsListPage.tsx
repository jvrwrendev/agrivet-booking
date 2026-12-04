import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Phone } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { StatusBadge } from "@/components/common/StatusBadge";
import { AccountApprovalActions } from "@/components/common/AccountApprovalActions";
import { getStatusVariant, humanize } from "@/lib/status";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Agent } from "@/types/agent";
import { useAgentsStore } from "../hooks/useAgentsStore";
import { useBookingsStore } from "@/features/bookings/hooks/useBookingsStore";
import { usePermissions } from "@/hooks/usePermissions";
import { formatDate, initials } from "@/lib/utils";

export function AgentsListPage() {
  const navigate = useNavigate();
  const { agents, loading, error, refresh, toggleStatus } = useAgentsStore();
  const { bookings } = useBookingsStore();
  const { can } = usePermissions();
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const canManage = can("agents.manage");

  const filtered = useMemo(
    () =>
      agents.filter((a) => {
        if (statusFilter !== "all" && a.status !== statusFilter) return false;
        return true;
      }),
    [agents, statusFilter]
  );

  const bookingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const booking of bookings) {
      counts.set(booking.agentId, (counts.get(booking.agentId) ?? 0) + 1);
    }
    return counts;
  }, [bookings]);

  const columns: DataTableColumn<Agent>[] = [
    {
      id: "fullName",
      header: "Agent",
      cell: (a) => (
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8">
            <AvatarImage src={a.avatar ?? undefined} alt={a.fullName} />
            <AvatarFallback>{initials(a.fullName)}</AvatarFallback>
          </Avatar>
          <div>
            <Link to={`/agents/${a.id}`} className="text-sm font-medium hover:text-primary-dark">
              {a.fullName}
            </Link>
            <div className="text-xs text-muted-foreground">{a.email}</div>
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "fullName",
    },
    {
      id: "contact",
      header: "Contact",
      cell: (a) => (
        <div className="flex items-center gap-1.5 text-sm">
          <Phone className="h-3.5 w-3.5 text-muted-foreground" />
          {a.contactNumber || "—"}
        </div>
      ),
      className: "hidden md:table-cell",
    },
    {
      id: "address",
      header: "Address",
      cell: (a) => (
        <span className="line-clamp-1 max-w-[240px] text-xs">
          {a.address || "—"}
        </span>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "bookings",
      header: "Bookings",
      cell: (a) => (
        <span className="font-medium">{bookingCounts.get(a.id) ?? 0}</span>
      ),
      sortable: true,
      sortKey: "totalBookings",
    },
    {
      id: "status",
      header: "Status",
      cell: (a) => (
        <StatusBadge
          variant={getStatusVariant(a.status)}
          label={humanize(a.status)}
        />
      ),
    },
    {
      id: "joined",
      header: "Registered",
      cell: (a) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(a.dateJoined)}
        </span>
      ),
      sortable: true,
      sortKey: "dateJoined",
      className: "hidden md:table-cell",
    },
    {
      id: "approved",
      header: "Approval",
      cell: (a) => (
        <div className="text-xs">
          <div className="text-muted-foreground">
            {a.approvedAt ? formatDate(a.approvedAt) : "—"}
          </div>
          {a.approvedByName ? (
            <div className="text-muted-foreground">by {a.approvedByName}</div>
          ) : null}
        </div>
      ),
      className: "hidden xl:table-cell",
    },
    {
      id: "actions",
      header: "",
      className: "w-12",
      cell: (a) => (
        <AccountApprovalActions
          targetName={a.fullName}
          status={a.status}
          canManage={canManage}
          onChangeStatus={(status, reason) => toggleStatus(a.id, status, reason)}
          viewHref={`/agents/${a.id}`}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agents"
        description="Sales agents who handle bookings and customer relationships."
        breadcrumbs={[{ label: "People" }, { label: "Agents" }]}
      />

      <DataTable<Agent>
        data={filtered}
        columns={columns}
        searchPlaceholder="Search agents..."
        searchKeys={["fullName", "email", "contactNumber", "address"]}
        rowKey={(a) => a.id}
        loading={loading}
        error={error}
        onRetry={refresh}
        onRowClick={(a) => navigate(`/agents/${a.id}`)}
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

    </div>
  );
}
