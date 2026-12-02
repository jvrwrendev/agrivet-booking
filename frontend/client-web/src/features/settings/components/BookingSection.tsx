import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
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

export function BookingSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({
    autoConfirm: false,
    allowCancellation: true,
    cancellationWindowHours: 24,
    requireDeposit: false,
    depositPercent: 20,
  });

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm(s.booking);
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
      const s = await updateSettingsSection("booking", form, version);
      setVersion(s.version);
      toast.success("Booking settings saved");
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
        <CardTitle className="text-base">Booking & Orders</CardTitle>
        <CardDescription>Booking confirmation, cancellation, and deposit preferences.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Toggle id="booking-auto-confirm" label="Auto-confirm bookings" description="Automatically mark new bookings as Confirmed and commit stock." checked={form.autoConfirm} onCheckedChange={(v) => setForm((f) => ({ ...f, autoConfirm: v }))} />
        <Toggle id="booking-allow-cancellation" label="Allow cancellations" description="Permit agents to cancel bookings within the window." checked={form.allowCancellation} onCheckedChange={(v) => setForm((f) => ({ ...f, allowCancellation: v }))} />
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="booking-cancellation-window">Cancellation window (hours)</Label>
          <Input id="booking-cancellation-window" type="number" value={form.cancellationWindowHours} onChange={(e) => setForm((f) => ({ ...f, cancellationWindowHours: Number(e.target.value) || 0 }))} disabled={!form.allowCancellation} />
        </div>
        <Toggle id="booking-require-deposit" label="Require deposit" description="Require a deposit before confirmation." checked={form.requireDeposit} onCheckedChange={(v) => setForm((f) => ({ ...f, requireDeposit: v }))} />
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="booking-deposit-percent">Deposit percentage</Label>
          <Input id="booking-deposit-percent" type="number" value={form.depositPercent} onChange={(e) => setForm((f) => ({ ...f, depositPercent: Number(e.target.value) || 0 }))} disabled={!form.requireDeposit} />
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