import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { getSettings, updateSettingsSection } from "../services/settings.service";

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

export function NotificationsSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({ enableNotifications: true, enableEmails: true });
  const [systemRest, setSystemRest] = useState({ maintenanceMode: false, debugMode: false });

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm({ enableNotifications: s.system.enableNotifications, enableEmails: s.system.enableEmails });
      setSystemRest({ maintenanceMode: s.system.maintenanceMode, debugMode: s.system.debugMode });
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
      const s = await updateSettingsSection("system", { ...form, ...systemRest }, version);
      setVersion(s.version);
      toast.success("Notification settings saved");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-sm text-muted-foreground">Loading…</div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Notifications</CardTitle>
        <CardDescription>Booking, order, inventory, and email preferences.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Toggle id="notifications-in-app" label="In-app notifications" description="Show real-time notifications in the header." checked={form.enableNotifications} onCheckedChange={(v) => setForm((f) => ({ ...f, enableNotifications: v }))} />
        <Toggle id="notifications-email" label="Email notifications" description="Email admins on key events." checked={form.enableEmails} onCheckedChange={(v) => setForm((f) => ({ ...f, enableEmails: v }))} />
        <Separator />
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving} aria-busy={saving}>
            <Save className="h-4 w-4" aria-hidden />
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}