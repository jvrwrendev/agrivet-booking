import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordInput } from "@/components/common/PasswordInput";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";
import { changePassword, listSessions, revokeSession, revokeAllSessions } from "@/features/auth/services/auth.service";
import { ApiError } from "@/lib/api-client";
import { getLoginHistory } from "../services/settings.service";

const EMPTY_PASSWORD = { current: "", newPassword: "", confirm: "" };

export function SecuritySection() {
  const [password, setPassword] = useState(EMPTY_PASSWORD);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);

  const load = async () => {
    try {
      const s = await listSessions();
      setSessions(s.sessions ?? []);
    } catch {
      // ignore
    }
    try {
      const h = await getLoginHistory({ pageSize: "20" });
      setHistory(h.items ?? []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleChangePassword = async () => {
    if (!password.current) {
      setPasswordError("Current password is required.");
      return;
    }
    if (password.newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password.newPassword !== password.confirm) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setPasswordError(null);
    setChanging(true);
    try {
      await changePassword({ currentPassword: password.current, newPassword: password.newPassword });
      setPassword(EMPTY_PASSWORD);
      toast.success("Password updated", { description: "Other devices have been signed out." });
      await load();
    } catch (error) {
      setPasswordError(error instanceof ApiError ? error.message : "Could not change your password. Please try again.");
    } finally {
      setChanging(false);
    }
  };

  const revoke = async (id: string) => {
    try {
      await revokeSession(id);
      toast.success("Session revoked");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to revoke session");
    }
  };

  const revokeAll = async () => {
    try {
      await revokeAllSessions();
      toast.success("Signed out everywhere");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    }
  };

  const sessionColumns: DataTableColumn<any>[] = [
    { id: "ip", header: "IP", cell: (s) => s.ip ?? "—", sortable: true },
    { id: "ua", header: "Device", cell: (s) => s.userAgent ?? "—", sortable: false },
    { id: "created", header: "Signed in", cell: (s) => new Date(s.createdAt).toLocaleString(), sortable: true },
    {
      id: "actions",
      header: "",
      cell: (s) => (
        <Button size="sm" variant="outline" disabled={s.current} onClick={() => revoke(s.id)}>
          {s.current ? "Current" : "Revoke"}
        </Button>
      ),
    },
  ];

  const historyColumns: DataTableColumn<any>[] = [
    { id: "email", header: "Email", cell: (h) => h.email, sortable: true },
    { id: "success", header: "Result", cell: (h) => (h.success ? "Success" : h.reason ?? "Failed"), sortable: true },
    { id: "ip", header: "IP", cell: (h) => h.ipAddress ?? "—", sortable: true },
    { id: "created", header: "Time", cell: (h) => new Date(h.createdAt).toLocaleString(), sortable: true },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Password</CardTitle>
          <CardDescription>Changing your password signs you out on every other device.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid max-w-md gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Current password</Label>
              <PasswordInput id="current-password" value={password.current} onChange={(e) => setPassword((p) => ({ ...p, current: e.target.value }))} placeholder="••••••••" autoComplete="current-password" label="current password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <PasswordInput id="new-password" value={password.newPassword} onChange={(e) => setPassword((p) => ({ ...p, newPassword: e.target.value }))} placeholder="••••••••" autoComplete="new-password" label="new password" />
              <p className="text-xs text-muted-foreground">At least {MIN_PASSWORD_LENGTH} characters.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-new-password">Confirm new password</Label>
              <PasswordInput id="confirm-new-password" value={password.confirm} onChange={(e) => setPassword((p) => ({ ...p, confirm: e.target.value }))} placeholder="••••••••" autoComplete="new-password" label="new password confirmation" />
            </div>
          </div>
          {passwordError && (
            <Alert variant="destructive" className="max-w-md">
              <AlertDescription>{passwordError}</AlertDescription>
            </Alert>
          )}
          <Separator />
          <div className="flex justify-end">
            <Button onClick={handleChangePassword} disabled={changing} aria-busy={changing}>
              <Save className="h-4 w-4" aria-hidden />
              {changing ? "Updating…" : "Update password"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active Sessions</CardTitle>
          <CardDescription>Devices currently signed in to your account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable data={sessions} columns={sessionColumns} rowKey={(r) => r.id} pageSize={10} />
          <div className="flex justify-end">
            <Button variant="outline" onClick={revokeAll}>Sign out everywhere</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Login History</CardTitle>
          <CardDescription>Recent sign-in attempts for your account.</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable data={history} columns={historyColumns} rowKey={(r) => r.id ?? String(r.createdAt)} pageSize={10} />
        </CardContent>
      </Card>
    </div>
  );
}