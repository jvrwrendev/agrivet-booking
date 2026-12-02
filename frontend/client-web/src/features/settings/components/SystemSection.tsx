import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { getSettings, updateSettingsSection, getSystemInfo } from "../services/settings.service";

function Toggle({ id, label, description, checked, onCheckedChange }: { id: string; label: string; description?: string; checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium">{label}</Label>
        {description && <p id={`${id}-description`} className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} aria-describedby={description ? `${id}-description` : undefined} />
    </div>
  );
}

export function SystemSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({ maintenanceMode: false, debugMode: false });
  const [notifRest, setNotifRest] = useState({ enableNotifications: true, enableEmails: true });
  const [info, setInfo] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm({ maintenanceMode: s.system.maintenanceMode, debugMode: s.system.debugMode });
      setNotifRest({ enableNotifications: s.system.enableNotifications, enableEmails: s.system.enableEmails });
      try { setInfo(await getSystemInfo()); } catch { /* ignore */ }
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const s = await updateSettingsSection("system", { ...form, ...notifRest }, version);
      setVersion(s.version);
      toast.success("System settings saved");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save (super admin required)");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">System Settings</CardTitle>
          <CardDescription>System information, maintenance mode, and debug settings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Toggle id="system-maintenance-mode" label="Maintenance mode" description="Disable write operations for the whole system." checked={form.maintenanceMode} onCheckedChange={(v) => setForm((f) => ({ ...f, maintenanceMode: v }))} />
          <Toggle id="system-debug-mode" label="Debug mode" description="Verbose logging for development." checked={form.debugMode} onCheckedChange={(v) => setForm((f) => ({ ...f, debugMode: v }))} />
          <Separator />
          <div className="flex justify-end">
            <Button onClick={save} disabled={saving} aria-busy={saving}>
              <Save className="h-4 w-4" aria-hidden />
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">System Information</CardTitle>
        </CardHeader>
        <CardContent>
          {info ? (
            <div className="grid gap-2 text-sm">
              <div>API version: {info.apiVersion}</div>
              <div>Node: {info.nodeVersion}</div>
              <div>Environment: {info.environment}</div>
              <div>Uptime: {info.uptimeSeconds}s</div>
              <div>DB latency: {info.dbLatencyMs}ms</div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Unavailable (super admin only).</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}