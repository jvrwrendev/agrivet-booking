import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Download,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/PageHeader";
import { StatisticsCard } from "@/components/common/StatisticsCard";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useDebounce } from "@/hooks/usePermissions";
import { useRealtimeRefresh } from "@/features/realtime/RealtimeProvider";
import { formatDateTime } from "@/lib/utils";
import { getStatusVariant, humanize } from "@/lib/status";
import type {
  AccountStatusHistoryEntry,
  AuditExportFormat,
  AuditExportScope,
  AuditListParams,
  AuditLog,
  AuditPage,
  LoginHistoryEntry,
} from "@/types/audit";
import {
  downloadAuditExport,
  listAccountStatusHistory,
  listAuditEvents,
  listLoginHistory,
} from "../services/audit-logs.service";

const MODULE_OPTIONS = [
  "Authentication",
  "Bookings",
  "Branch Orders",
  "Inventory",
  "Products",
  "Categories",
  "Suppliers",
  "Customers",
  "Agents",
  "Branches",
  "Users",
  "Settings",
  "Reports",
  "Audit Logs",
];

const ACTION_OPTIONS = [
  "Create",
  "Update",
  "Delete",
  "Status Change",
  "Assign",
  "Reassign",
  "Discount",
  "Approve",
  "Reject",
  "Received",
  "Return to Review",
  "Stock Commit",
  "Stock Release",
  "Export",
];

const ACCOUNT_STATUS_OPTIONS = [
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
  "PENDING",
  "APPROVED",
  "DECLINED",
];

type Sort = { key: string; direction: "asc" | "desc" };

interface Resource<T> {
  data: AuditPage<T> | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  search: string;
  setSearch: (value: string) => void;
  page: number;
  setPage: (page: number) => void;
  pageSize: number;
  setPageSize: (size: number) => void;
  sort: Sort | null;
  setSort: (sort: Sort | null) => void;
  filters: Record<string, string | undefined>;
  setFilter: (key: string, value: string | undefined) => void;
  clearFilters: () => void;
}

function useAuditResource<T>(
  fetcher: (params: AuditListParams) => Promise<AuditPage<T>>,
  initialSort: Sort,
): Resource<T> {
  const [data, setData] = useState<AuditPage<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearchValue] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<Sort | null>(initialSort);
  const [filters, setFilters] = useState<Record<string, string | undefined>>({});
  const debouncedSearch = useDebounce(search, 300);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetcher({
        ...filters,
        page,
        pageSize,
        search: debouncedSearch.trim() || undefined,
        sortBy: sort?.key,
        sortOrder: sort?.direction,
      });
      if (id !== requestId.current) return;
      setData(result);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof Error ? err.message : "Could not load audit data.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [fetcher, filters, page, pageSize, debouncedSearch, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtimeRefresh("audit-logs", () => {
    void load();
  });

  const setSearch = useCallback((value: string) => {
    setSearchValue(value);
    setPage(1);
  }, []);

  const setFilter = useCallback((key: string, value: string | undefined) => {
    setFilters((prev) => ({ ...prev, [key]: value || undefined }));
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({});
    setSearchValue("");
    setPage(1);
  }, []);

  return {
    data,
    loading,
    error,
    reload: load,
    search,
    setSearch,
    page,
    setPage,
    pageSize,
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
    sort,
    setSort,
    filters,
    setFilter,
    clearFilters,
  };
}

function startOfDate(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function endOfDate(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T23:59:59.999`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function dateInputValue(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function AuditStats({ resource }: { resource: Resource<unknown> }) {
  const summary = resource.data?.summary;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatisticsCard
        label="Total Activities"
        value={summary?.total ?? 0}
        icon={<Activity className="h-5 w-5" />}
        hint="Matching the current filters"
      />
      <StatisticsCard
        label="Today's Activities"
        value={summary?.today ?? 0}
        icon={<CalendarDays className="h-5 w-5" />}
        hint="Since midnight (Asia/Manila)"
      />
      <StatisticsCard
        label="Successful Activities"
        value={summary?.success ?? 0}
        icon={<CheckCircle2 className="h-5 w-5" />}
        hint="Completed without errors"
      />
      <StatisticsCard
        label="Failed Activities"
        value={summary?.failed ?? 0}
        icon={<XCircle className="h-5 w-5" />}
        hint="Rejected or errored requests"
      />
    </div>
  );
}

interface DetailSection {
  label: string;
  value: unknown;
}

interface DetailDrawerState {
  title: string;
  subtitle?: string;
  fields: { label: string; value: ReactNode }[];
  sections?: DetailSection[];
}

function JsonBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  return (
    <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function DetailsDrawer({
  state,
  onOpenChange,
}: {
  state: DetailDrawerState | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={state !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{state?.title ?? "Details"}</SheetTitle>
          {state?.subtitle ? (
            <SheetDescription>{state.subtitle}</SheetDescription>
          ) : null}
        </SheetHeader>
        {state ? (
          <div className="mt-5 space-y-5">
            <dl className="grid gap-3 sm:grid-cols-2">
              {state.fields.map((field) => (
                <div key={field.label} className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {field.label}
                  </dt>
                  <dd className="mt-0.5 break-words text-sm text-foreground">
                    {field.value}
                  </dd>
                </div>
              ))}
            </dl>
            {(state.sections ?? []).map((section) => (
              <div key={section.label}>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {section.label}
                </p>
                <JsonBlock value={section.value} />
              </div>
            ))}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function ExportButtons({
  scope,
  filters,
}: {
  scope: AuditExportScope;
  filters: Record<string, string | undefined>;
}) {
  const [exporting, setExporting] = useState<AuditExportFormat | null>(null);

  const run = async (format: AuditExportFormat) => {
    setExporting(format);
    try {
      const exportFilters = { ...filters };
      if (scope === "status") {
        exportFilters.accountStatus = exportFilters.status;
        delete exportFilters.status;
      }
      await downloadAuditExport({ scope, format, filters: exportFilters });
      toast.success(`Audit ${format.toUpperCase()} exported`);
    } catch (error) {
      toast.error("Could not export audit data", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={exporting !== null}
        onClick={() => void run("csv")}
      >
        <Download className="h-4 w-4" aria-hidden />
        {exporting === "csv" ? "Exporting…" : "Export CSV"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={exporting !== null}
        onClick={() => void run("pdf")}
      >
        <Download className="h-4 w-4" aria-hidden />
        {exporting === "pdf" ? "Exporting…" : "Export PDF"}
      </Button>
    </div>
  );
}

function DateRangeFilter({
  resource,
}: {
  resource: Resource<unknown>;
}) {
  return (
    <>
      <Input
        type="date"
        aria-label="From date"
        className="h-9 w-[150px]"
        value={dateInputValue(resource.filters.from)}
        onChange={(event) => resource.setFilter("from", startOfDate(event.target.value))}
      />
      <Input
        type="date"
        aria-label="To date"
        className="h-9 w-[150px]"
        value={dateInputValue(resource.filters.to)}
        onChange={(event) => resource.setFilter("to", endOfDate(event.target.value))}
      />
    </>
  );
}

function EventsTab() {
  const resource = useAuditResource(listAuditEvents, {
    key: "createdAt",
    direction: "desc",
  });
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const columns: DataTableColumn<AuditLog>[] = [
    {
      id: "createdAt",
      header: "Time",
      cell: (log) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatDateTime(log.createdAt)}
        </span>
      ),
      sortable: true,
      sortKey: "createdAt",
    },
    {
      id: "actor",
      header: "Actor",
      cell: (log) => (
        <div>
          <div className="text-sm font-medium">{log.actorName}</div>
          <div className="text-xs text-muted-foreground">
            {log.actorRole ? humanize(log.actorRole) : log.actorId ?? "—"}
          </div>
        </div>
      ),
      sortable: true,
      sortKey: "actorName",
    },
    {
      id: "action",
      header: "Action",
      cell: (log) => <StatusBadge label={log.action} />,
      sortable: true,
      sortKey: "action",
    },
    {
      id: "module",
      header: "Module",
      cell: (log) => log.module,
      sortable: true,
      sortKey: "module",
    },
    {
      id: "status",
      header: "Status",
      cell: (log) => (
        <StatusBadge
          variant={getStatusVariant(log.status.toLowerCase())}
          label={humanize(log.status)}
        />
      ),
      sortable: true,
      sortKey: "status",
    },
    {
      id: "description",
      header: "Description",
      cell: (log) => (
        <span className="line-clamp-2 max-w-[340px] text-sm">{log.description}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <AuditStats resource={resource} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={resource.filters.module ?? "all"}
            onValueChange={(value) =>
              resource.setFilter("module", value === "all" ? undefined : value)
            }
          >
            <SelectTrigger className="h-9 w-[150px]" aria-label="Filter by module">
              <SelectValue placeholder="Module" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              {MODULE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={resource.filters.action ?? "all"}
            onValueChange={(value) =>
              resource.setFilter("action", value === "all" ? undefined : value)
            }
          >
            <SelectTrigger className="h-9 w-[150px]" aria-label="Filter by action">
              <SelectValue placeholder="Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              {ACTION_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={resource.filters.status ?? "all"}
            onValueChange={(value) =>
              resource.setFilter("status", value === "all" ? undefined : value)
            }
          >
            <SelectTrigger className="h-9 w-[130px]" aria-label="Filter by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="SUCCESS">Success</SelectItem>
              <SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter resource={resource} />
          <Button variant="ghost" size="sm" onClick={resource.clearFilters}>
            Clear
          </Button>
        </div>
        <ExportButtons scope="audit" filters={{ ...resource.filters, search: resource.search }} />
      </div>

      <DataTable<AuditLog>
        data={resource.data?.items ?? []}
        columns={columns}
        rowKey={(log) => log.id}
        loading={resource.loading}
        error={resource.error}
        onRetry={() => void resource.reload()}
        onRowClick={(log) => setSelected(log)}
        searchPlaceholder="Search actor, module, description…"
        emptyState={
          <EmptyState
            title="No audit events"
            description="Activities will appear here as users work in the system."
          />
        }
        serverMode={{
          search: resource.search,
          onSearchChange: resource.setSearch,
          page: resource.data?.page ?? resource.page,
          pageSize: resource.data?.pageSize ?? resource.pageSize,
          total: resource.data?.total ?? 0,
          onPageChange: resource.setPage,
          onPageSizeChange: resource.setPageSize,
          sort: resource.sort,
          onSortChange: resource.setSort,
        }}
      />

      <DetailsDrawer
        state={selected ? {
          title: selected.description,
          subtitle: `${selected.actorName} · ${formatDateTime(selected.createdAt)}`,
          fields: [
            { label: "Actor", value: selected.actorName },
            { label: "Role", value: selected.actorRole ? humanize(selected.actorRole) : "—" },
            { label: "Module", value: selected.module },
            { label: "Action", value: selected.action },
            { label: "Status", value: humanize(selected.status) },
            { label: "Entity", value: selected.entityType ?? "—" },
            { label: "Entity ID", value: selected.entityId ?? "—" },
            { label: "IP address", value: selected.ipAddress ?? "—" },
            { label: "User agent", value: selected.userAgent ?? "—" },
            { label: "Timestamp", value: formatDateTime(selected.createdAt) },
          ],
          sections: [
            { label: "Previous values", value: selected.previousValues },
            { label: "Updated values", value: selected.newValues },
            { label: "Metadata", value: selected.metadata },
          ],
        } : null}
        onOpenChange={(open) => { if (!open) setSelected(null); }}
      />
    </div>
  );
}

function LoginHistoryTab() {
  const resource = useAuditResource(listLoginHistory, {
    key: "createdAt",
    direction: "desc",
  });
  const [selected, setSelected] = useState<LoginHistoryEntry | null>(null);

  const columns: DataTableColumn<LoginHistoryEntry>[] = [
    { id: "createdAt", header: "Time", cell: (row) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</span>, sortable: true, sortKey: "createdAt" },
    { id: "email", header: "Email", cell: (row) => <span className="text-sm">{row.email}</span>, sortable: true, sortKey: "email" },
    { id: "user", header: "User", cell: (row) => <div><div className="text-sm">{row.user?.name ?? "—"}</div><div className="text-xs text-muted-foreground">{row.user?.role ? humanize(row.user.role) : "Unknown account"}</div></div> },
    { id: "success", header: "Result", cell: (row) => <StatusBadge variant={row.success ? "success" : "destructive"} label={row.success ? "Success" : "Failed"} />, sortable: true, sortKey: "success" },
    { id: "reason", header: "Reason", cell: (row) => <span className="text-xs text-muted-foreground">{row.reason ? humanize(row.reason) : "—"}</span> },
    { id: "ip", header: "IP", cell: (row) => <span className="text-xs text-muted-foreground">{row.ipAddress ?? "—"}</span> },
  ];

  return (
    <div className="space-y-4">
      <AuditStats resource={resource} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={resource.filters.success ?? "all"}
            onValueChange={(value) =>
              resource.setFilter("success", value === "all" ? undefined : value)
            }
          >
            <SelectTrigger className="h-9 w-[140px]" aria-label="Filter by result">
              <SelectValue placeholder="Result" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All results</SelectItem>
              <SelectItem value="true">Successful</SelectItem>
              <SelectItem value="false">Failed</SelectItem>
            </SelectContent>
          </Select>
          <DateRangeFilter resource={resource} />
          <Button variant="ghost" size="sm" onClick={resource.clearFilters}>Clear</Button>
        </div>
        <ExportButtons scope="login" filters={{ ...resource.filters, search: resource.search }} />
      </div>

      <DataTable<LoginHistoryEntry>
        data={resource.data?.items ?? []}
        columns={columns}
        rowKey={(row) => row.id}
        loading={resource.loading}
        error={resource.error}
        onRetry={() => void resource.reload()}
        onRowClick={setSelected}
        searchPlaceholder="Search email, user, reason, IP…"
        emptyState={<EmptyState title="No login history" description="Sign-in attempts will appear here." />}
        serverMode={{
          search: resource.search,
          onSearchChange: resource.setSearch,
          page: resource.data?.page ?? resource.page,
          pageSize: resource.data?.pageSize ?? resource.pageSize,
          total: resource.data?.total ?? 0,
          onPageChange: resource.setPage,
          onPageSizeChange: resource.setPageSize,
          sort: resource.sort,
          onSortChange: resource.setSort,
        }}
      />

      <DetailsDrawer
        state={selected ? {
          title: selected.success ? "Successful sign-in" : "Failed sign-in",
          subtitle: selected.email,
          fields: [
            { label: "Email", value: selected.email },
            { label: "User", value: selected.user?.name ?? "—" },
            { label: "Role", value: selected.user?.role ? humanize(selected.user.role) : "—" },
            { label: "Result", value: selected.success ? "Success" : "Failed" },
            { label: "Reason", value: selected.reason ? humanize(selected.reason) : "—" },
            { label: "IP address", value: selected.ipAddress ?? "—" },
            { label: "User agent", value: selected.userAgent ?? "—" },
            { label: "Session", value: selected.sessionId ?? "—" },
            { label: "Timestamp", value: formatDateTime(selected.createdAt) },
          ],
        } : null}
        onOpenChange={(open) => { if (!open) setSelected(null); }}
      />
    </div>
  );
}

function AccountStatusTab() {
  const resource = useAuditResource(listAccountStatusHistory, {
    key: "createdAt",
    direction: "desc",
  });
  const [selected, setSelected] = useState<AccountStatusHistoryEntry | null>(null);

  const columns: DataTableColumn<AccountStatusHistoryEntry>[] = [
    { id: "createdAt", header: "Time", cell: (row) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</span>, sortable: true, sortKey: "createdAt" },
    { id: "user", header: "Account", cell: (row) => <div><div className="text-sm font-medium">{row.user.name}</div><div className="text-xs text-muted-foreground">{row.user.email}</div></div> },
    { id: "role", header: "Role", cell: (row) => <StatusBadge label={humanize(row.user.role)} /> },
    { id: "status", header: "Status", cell: (row) => <div className="flex items-center gap-1.5 text-xs"><span className="text-muted-foreground">{row.previousStatus ? humanize(row.previousStatus) : "New"}</span><span aria-hidden>→</span><StatusBadge variant={getStatusVariant(row.status.toLowerCase())} label={humanize(row.status)} /></div>, sortable: true, sortKey: "status" },
    { id: "reason", header: "Reason", cell: (row) => <span className="line-clamp-2 max-w-[260px] text-xs text-muted-foreground">{row.reason ?? "—"}</span> },
    { id: "actor", header: "Changed by", cell: (row) => <span className="text-sm">{row.actorName ?? "System"}</span>, sortable: true, sortKey: "actorName" },
  ];

  return (
    <div className="space-y-4">
      <AuditStats resource={resource} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={resource.filters.status ?? "all"}
            onValueChange={(value) =>
              resource.setFilter("status", value === "all" ? undefined : value)
            }
          >
            <SelectTrigger className="h-9 w-[150px]" aria-label="Filter by account status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {ACCOUNT_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>{humanize(option)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DateRangeFilter resource={resource} />
          <Button variant="ghost" size="sm" onClick={resource.clearFilters}>Clear</Button>
        </div>
        <ExportButtons scope="status" filters={{ ...resource.filters, search: resource.search }} />
      </div>

      <DataTable<AccountStatusHistoryEntry>
        data={resource.data?.items ?? []}
        columns={columns}
        rowKey={(row) => row.id}
        loading={resource.loading}
        error={resource.error}
        onRetry={() => void resource.reload()}
        onRowClick={setSelected}
        searchPlaceholder="Search account, actor, reason…"
        emptyState={<EmptyState title="No account status changes" description="Approvals, rejections, and suspensions will appear here." />}
        serverMode={{
          search: resource.search,
          onSearchChange: resource.setSearch,
          page: resource.data?.page ?? resource.page,
          pageSize: resource.data?.pageSize ?? resource.pageSize,
          total: resource.data?.total ?? 0,
          onPageChange: resource.setPage,
          onPageSizeChange: resource.setPageSize,
          sort: resource.sort,
          onSortChange: resource.setSort,
        }}
      />

      <DetailsDrawer
        state={selected ? {
          title: `${selected.user.name} · ${humanize(selected.status)}`,
          subtitle: selected.user.email,
          fields: [
            { label: "Account", value: selected.user.name },
            { label: "Email", value: selected.user.email },
            { label: "Role", value: humanize(selected.user.role) },
            { label: "Previous status", value: selected.previousStatus ? humanize(selected.previousStatus) : "New" },
            { label: "New status", value: humanize(selected.status) },
            { label: "Reason", value: selected.reason ?? "—" },
            { label: "Changed by", value: selected.actorName ?? "System" },
            { label: "Timestamp", value: formatDateTime(selected.createdAt) },
          ],
        } : null}
        onOpenChange={(open) => { if (!open) setSelected(null); }}
      />
    </div>
  );
}

export function AuditLogsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Centralized activity, authentication, and account-status history."
        breadcrumbs={[{ label: "Administration" }, { label: "Audit Logs" }]}
      />
      <Tabs defaultValue="events" className="space-y-4">
        <TabsList>
          <TabsTrigger value="events">Audit Events</TabsTrigger>
          <TabsTrigger value="logins">Login History</TabsTrigger>
          <TabsTrigger value="statuses">Account Status History</TabsTrigger>
        </TabsList>
        <TabsContent value="events"><EventsTab /></TabsContent>
        <TabsContent value="logins"><LoginHistoryTab /></TabsContent>
        <TabsContent value="statuses"><AccountStatusTab /></TabsContent>
      </Tabs>
    </div>
  );
}
