import { Link } from "react-router-dom";
import { ArrowRight, ScrollText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePermissions } from "@/hooks/usePermissions";

/**
 * Settings no longer duplicates the audit table. The full experience lives in
 * the dedicated Audit Logs module.
 */
export function AuditLogsSection() {
  const { can } = usePermissions();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ScrollText className="h-4 w-4 text-muted-foreground" aria-hidden />
          Audit Logs
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="max-w-xl text-sm text-muted-foreground">
          Review audit events, login history, and account status changes in the
          centralized Audit Logs module. Records are read-only and cannot be
          edited or deleted here.
        </p>
        {can("audit_logs.view") ? (
          <Button asChild variant="outline">
            <Link to="/audit-logs">
              Open Audit Logs
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            Your role does not have access to audit records.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
