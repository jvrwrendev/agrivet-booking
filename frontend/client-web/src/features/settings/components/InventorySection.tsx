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

function Toggle({ id, label, description, checked, onCheckedChange, disabled }: { id: string; label: string; description?: string; checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium">{label}</Label>
        {description && <p id={`${id}-description`} className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-describedby={description ? `${id}-description` : undefined} />
    </div>
  );
}

export function InventorySection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({
    lowStockThreshold: 25,
    enableReservations: true,
    enableTransfers: false,
    autoReorder: false,
  });

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm(s.inventory);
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
      const payload = { ...form, enableTransfers: false };
      const s = await updateSettingsSection("inventory", payload, version);
      setVersion(s.version);
      setForm(s.inventory);
      toast.success("Inventory settings saved");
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
        <CardTitle className="text-base">Inventory Settings</CardTitle>
        <CardDescription>Stock thresholds, reservations, and reorder preferences.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="inventory-low-stock-threshold">Low-stock threshold (fallback)</Label>
          <Input id="inventory-low-stock-threshold" type="number" value={form.lowStockThreshold} onChange={(e) => setForm((f) => ({ ...f, lowStockThreshold: Number(e.target.value) || 0 }))} />
          <p className="text-xs text-muted-foreground">Used when a product has no minimum stock level set.</p>
        </div>
        <Toggle id="inventory-enable-reservations" label="Enable stock reservations" description="Reserve stock for bookings before commitment." checked={form.enableReservations} onCheckedChange={(v) => setForm((f) => ({ ...f, enableReservations: v }))} />
        <Toggle id="inventory-enable-transfers" label="Enable inter-branch transfers" description="Not available: inventory is tracked as one global quantity per product." checked={false} onCheckedChange={() => {}} disabled />
        <Toggle id="inventory-auto-reorder" label="Auto-reorder suggestions" description="Show suggested reorder quantities on low-stock alerts." checked={form.autoReorder} onCheckedChange={(v) => setForm((f) => ({ ...f, autoReorder: v }))} />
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