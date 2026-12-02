import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, MoreHorizontal, Phone } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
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

import type { Agent } from "@/types/agent";
import { useAgentsStore } from "../hooks/useAgentsStore";
import { useBookingsStore } from "@/features/bookings/hooks/useBookingsStore";
import { AgentDetailDialog } from "../components/AgentDetailDialog";
import { formatDate, initials } from "@/lib/utils";

export function AgentsListPage() {
  const { agents, loading, error, refresh } = useAgentsStore();
  const { bookings } = useBookingsStore();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewing, setViewing] = useState<Agent | null>(null);

  useEffect(() => {
    const id = searchParams.get("view");
    if (!id) return;
    const found = agents.find((a) => a.id === id);
    if (found) setViewing(found);
  }, [searchParams, agents]);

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
            <AvatarFallback>{initials(a.fullName)}</AvatarFallback>
          </Avatar>
          <div>
            <button
              type="button"
              onClick={() => setViewing(a)}
              className="text-left text-sm font-medium hover:text-primary-dark"
            >
              {a.fullName}
            </button>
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
      header: "Date Joined",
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
      id: "actions",
      header: "",
      className: "w-12",
      cell: (a) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label={`Actions for ${a.fullName}`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setViewing(a)}>
              <Eye className="h-4 w-4" />
              View details
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
        toolbar={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filter by status" className="h-10 w-full sm:w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <AgentDetailDialog
        agent={viewing}
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
      />
    </div>
  );
}
