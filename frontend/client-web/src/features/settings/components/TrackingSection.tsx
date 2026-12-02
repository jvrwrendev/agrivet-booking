import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { getSettings, updateSettingsSection } from "../services/settings.service";

export function TrackingSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({
    onlineThresholdSeconds: 45,
    inactiveThresholdMinutes: 5,
    futureToleranceMinutes: 5,
    duplicateSuppressionSeconds: 10,
    updateRateLimitPerMinute: 30,
    historyDefaultLimit: 100,
    historyMaxLimit: 500,
  });

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm(s.tracking);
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
      const s = await updateSettingsSection("tracking", form, version);
      setVersion(s.version);
      toast.success("Tracking settings saved");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save (super admin required)");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-sm text-muted-foreground">Loading…</div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Location Tracking</CardTitle>
        <CardDescription>Agent GPS tracking configuration (super admin only).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {[
            ["onlineThresholdSeconds", "Online threshold (seconds)"],
            ["inactiveThresholdMinutes", "Inactive threshold (minutes)"],
            ["futureToleranceMinutes", "Future timestamp tolerance (minutes)"],
            ["duplicateSuppressionSeconds", "Duplicate suppression (seconds)"],
            ["updateRateLimitPerMinute", "Update rate limit (per minute)"],
            ["historyDefaultLimit", "History default limit"],
            ["historyMaxLimit", "History max limit"],
          ].map(([key, label]) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`tracking-${key}`}>{label}</Label>
              <Input
                id={`tracking-${key}`}
                type="number"
                value={(form as any)[key]}
                onChange={(e) => setForm((f) => ({ ...f, [key]: Number(e.target.value) || 0 }))}
              />
            </div>
          ))}
        </div>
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