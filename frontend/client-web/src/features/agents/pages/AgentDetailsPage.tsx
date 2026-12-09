import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Clock3, Pencil, PhilippinePeso, ShoppingCart, Trash2, TrendingUp, Users } from "lucide-react";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { DescriptionList } from "@/components/common/DescriptionList";
import { NotFound } from "@/components/common/NotFound";
import { StatusBadge } from "@/components/common/StatusBadge";
import { BookingRecordsTable, CustomerRecordsTable } from "@/components/common/related-records";
import {
  EntityBackButton,
  EntityDetailSkeleton,
  EntityDetailTabs,
  EntityInfoCard,
  EntityPageHeader,
  EntityStatsGrid,
  useEntityTab,
} from "@/components/common/entity-detail";
import { AccountApprovalActions } from "@/components/common/AccountApprovalActions";
import { ClickableAvatar } from "@/components/common/ClickableAvatar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { usePermissions } from "@/hooks/usePermissions";
import { getStatusVariant, humanize } from "@/lib/status";
import { formatCurrency, formatDate, formatDateTime, initials, relativeTime } from "@/lib/utils";
import type { Booking } from "@/types/booking";
import { listBookings } from "@/features/bookings/services/bookings.service";
import { useCustomersStore } from "@/features/customers/hooks/useCustomersStore";
import { deleteUser } from "@/features/users/services/users.service";
import { useAgentsStore } from "../hooks/useAgentsStore";
import { AgentEditDialog } from "../components/AgentEditDialog";
import { agentLocationService } from "../locations/services/agentLocationService";
import type { AgentLocation, AgentLocationHistoryPoint } from "../locations/types";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "customers", label: "Customers" },
  { id: "bookings", label: "Bookings" },
  { id: "sales", label: "Sales Performance" },
  { id: "locations", label: "Location History" },
];
const EMPTY_SUMMARY = { total: 0, pending: 0, completed: 0, cancelled: 0, totalAmount: 0, completedAmount: 0 };

export function AgentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const { getAgent, loading, refresh, toggleStatus } = useAgentsStore();
  const { customers, loading: customersLoading, error: customersError, refresh: refreshCustomers } = useCustomersStore();
  const [tab, setTab] = useEntityTab("overview", TABS.map((t) => t.id));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [location, setLocation] = useState<AgentLocation | null>(null);
  const [history, setHistory] = useState<AgentLocationHistoryPoint[]>([]);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

  const agent = id ? getAgent(id) : undefined;
  const agentCustomers = customers.filter((c) => c.assignedAgentId === id);

  const loadBookings = useCallback(async () => {
    if (!id) return;
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const result = await listBookings({ agentId: id, pageSize: 100, sortBy: "createdAt", sortOrder: "desc" });
      setBookings(result.bookings);
      setSummary(result.summary);
    } catch {
      setBookingsError("Could not load agent bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }, [id]);

  const loadLocations = useCallback(async () => {
    if (!id) return;
    setLocationLoading(true);
    setLocationError(null);
    try {
      const [latest, points] = await Promise.all([
        agentLocationService.getLocation?.(id) ?? Promise.resolve(null),
        agentLocationService.getHistory?.(id, { limit: 100 }) ?? Promise.resolve([]),
      ]);
      setLocation(latest);
      setHistory(points);
    } catch {
      setLocationError("Could not load agent location history.");
    } finally {
      setLocationLoading(false);
    }
  }, [id]);

  useEffect(() => { void loadBookings(); void loadLocations(); }, [loadBookings, loadLocations]);

  if (loading && !agent) return <EntityDetailSkeleton />;
  if (!agent) return <NotFound title="Agent not found" backHref="/agents" />;

  const completionRate = summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0;
  const historyColumns: DataTableColumn<AgentLocationHistoryPoint>[] = [
    { id: "recordedAt", header: "Recorded", cell: (p) => formatDateTime(p.recordedAt), sortable: true, sortKey: "recordedAt" },
    { id: "location", header: "Location", cell: (p) => p.locationLabel || `${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)}` },
    { id: "accuracy", header: "Accuracy", cell: (p) => p.accuracy == null ? "—" : `${Math.round(p.accuracy)} m` },
    { id: "speed", header: "Speed", cell: (p) => p.speed == null ? "—" : `${p.speed.toFixed(1)} m/s` },
    { id: "status", header: "Status", cell: (p) => <StatusBadge variant={getStatusVariant(p.status)} label={humanize(p.status)} /> },
  ];

  return (
    <div className="space-y-6">
      <EntityBackButton href="/agents" label="Back to agents" />
      <EntityPageHeader
        icon={
          <ClickableAvatar
            src={agent.avatar ?? undefined}
            alt={agent.fullName}
            className="h-14 w-14"
            fallback={initials(agent.fullName)}
          />
        }
        title={agent.fullName}
        subtitle={`${agent.email} · Joined ${formatDate(agent.dateJoined)}`}
        badge={<StatusBadge variant={getStatusVariant(agent.status)} label={humanize(agent.status)} />}
        breadcrumbs={[{ label: "People" }, { label: "Agents", href: "/agents" }, { label: agent.fullName }]}
        actions={can("agents.manage") ? (
          <AccountApprovalActions
            targetName={agent.fullName}
            status={agent.status}
            canManage
            onChangeStatus={(status, reason) => toggleStatus(agent.id, status, reason)}
            extraItems={
              <>
                <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(true)}><Trash2 className="h-4 w-4" />Delete</DropdownMenuItem>
              </>
            }
            inlineApproval
          />
        ) : undefined}
      />

      <EntityStatsGrid loading={bookingsLoading || customersLoading} stats={[
        { label: "Total Customers", value: agentCustomers.length, icon: <Users className="h-5 w-5" /> },
        { label: "Total Bookings", value: summary.total, icon: <ShoppingCart className="h-5 w-5" /> },
        { label: "Pending Bookings", value: summary.pending, icon: <Clock3 className="h-5 w-5" /> },
        { label: "Completed Bookings", value: summary.completed, icon: <CheckCircle2 className="h-5 w-5" /> },
        { label: "Total Sales", value: formatCurrency(summary.completedAmount), icon: <PhilippinePeso className="h-5 w-5" /> },
        { label: "Completion Rate", value: `${completionRate}%`, icon: <TrendingUp className="h-5 w-5" /> },
      ]} />

      <EntityDetailTabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <EntityInfoCard title="Agent information">
            <DescriptionList columns={2} items={[
              { label: "Full name", value: agent.fullName },
              { label: "Email", value: agent.email },
              { label: "Contact number", value: agent.contactNumber || "—" },
              { label: "Address", value: agent.address || "—" },
              { label: "Account status", value: humanize(agent.status) },
              { label: "Date joined", value: formatDate(agent.dateJoined) },
              { label: "Approved at", value: agent.approvedAt ? formatDate(agent.approvedAt) : "—" },
              { label: "Approved by", value: agent.approvedByName || "—" },
              ...(agent.declineReason ? [{ label: "Decline reason", value: agent.declineReason }] : []),
              ...(agent.suspendReason ? [{ label: "Suspension reason", value: agent.suspendReason }] : []),
            ]} />
          </EntityInfoCard>
          <EntityInfoCard title="Latest location & activity">
            {locationLoading ? <p className="text-sm text-muted-foreground">Loading location...</p> : location ? (
              <DescriptionList columns={1} items={[
                { label: "Status", value: humanize(location.status) },
                { label: "Location", value: location.locationLabel || (location.latitude != null && location.longitude != null ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}` : "No GPS fix") },
                { label: "Last seen", value: location.lastUpdated ? relativeTime(location.lastUpdated) : "—" },
                { label: "Recent activity", value: history[0] ? formatDateTime(history[0].recordedAt) : "No location activity" },
              ]} />
            ) : <p className="text-sm text-muted-foreground">No location data available.</p>}
          </EntityInfoCard>
        </div>
      )}
      {tab === "customers" && <CustomerRecordsTable customers={agentCustomers} loading={customersLoading} error={customersError} onRetry={refreshCustomers} />}
      {tab === "bookings" && <BookingRecordsTable bookings={bookings} loading={bookingsLoading} error={bookingsError} onRetry={loadBookings} showCustomer />}
      {tab === "sales" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <EntityInfoCard title="Gross sales"><p className="text-2xl font-semibold">{formatCurrency(summary.totalAmount)}</p></EntityInfoCard>
            <EntityInfoCard title="Completed sales"><p className="text-2xl font-semibold">{formatCurrency(summary.completedAmount)}</p></EntityInfoCard>
            <EntityInfoCard title="Completion rate"><p className="text-2xl font-semibold">{completionRate}%</p></EntityInfoCard>
          </div>
          <BookingRecordsTable bookings={bookings.filter((b) => b.status === "completed")} loading={bookingsLoading} error={bookingsError} onRetry={loadBookings} showCustomer />
        </div>
      )}
      {tab === "locations" && <DataTable data={history} columns={historyColumns} rowKey={(p) => p.id} loading={locationLoading} error={locationError} onRetry={loadLocations} searchPlaceholder="Search location history..." searchKeys={["locationLabel"]} pageSize={10} />}

      <AgentEditDialog agent={editing ? agent : null} onOpenChange={setEditing} />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete agent"
        description={`Delete ${agent.fullName}? This permanently removes the agent account and may affect linked customer records.`}
        confirmText={deletePending ? "Deleting..." : "Delete"}
        destructive
        onConfirm={async () => {
          setDeletePending(true);
          try { await deleteUser(agent.id); await refresh(); navigate("/agents"); } catch { /* API error is shown by the request layer. */ } finally { setDeletePending(false); }
        }}
      />
    </div>
  );
}