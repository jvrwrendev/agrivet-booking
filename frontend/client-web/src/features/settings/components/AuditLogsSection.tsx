import { useEffect, useState } from "react";

import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { StatusBadge } from "@/components/common/StatusBadge";
import { listAuditLogs } from "../services/settings.service";
import type { AuditLog } from "@/types/audit";

export function AuditLogsSection() {
  const [data, setData] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await listAuditLogs({ pageSize: "50" });
      const items = (res.items ?? []).map((i: any) => ({
        id: i.id,
        actorId: i.actorId,
        actorName: i.actorName,
        action: i.action,
        module: i.module,
        entityType: i.entityType,
        entityId: i.entityId,
        description: i.description,
        ipAddress: i.ipAddress,
        userAgent: i.userAgent,
        metadata: i.metadata,
        timestamp: i.createdAt,
      }));
      setData(items);
    } catch {
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const columns: DataTableColumn<AuditLog>[] = [
    { id: "user", header: "User", cell: (l) => <div><div className="text-sm font-medium">{l.actorName}</div><div className="text-xs text-muted-foreground">{l.actorId ?? "—"}</div></div>, sortable: true },
    { id: "action", header: "Action", cell: (l) => <StatusBadge label={l.action} />, sortable: true },
    { id: "module", header: "Module", cell: (l) => l.module, sortable: true },
    { id: "description", header: "Description", cell: (l) => l.description, sortable: false },
    { id: "ip", header: "IP", cell: (l) => l.ipAddress ?? "—", sortable: true },
    { id: "timestamp", header: "Time", cell: (l) => new Date(l.timestamp).toLocaleString(), sortable: true },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Audit Logs" description="Actual user activities and configuration history." />
      {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : <DataTable data={data} columns={columns} rowKey={(r) => r.id} pageSize={20} />}
    </div>
  );
}