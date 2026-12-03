import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ImageUpload } from "@/components/common/ImageUpload";
import { getSettings, updateSettingsSection } from "../services/settings.service";
import { useBranding } from "../hooks/useBranding";

export function GeneralSection() {
  const { refreshBranding } = useBranding();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({
    businessName: "",
    contactNumber: "",
    email: "",
    address: "",
    currency: "PHP" as const,
    timezone: "Asia/Manila",
    logo: null as string | null,
  });

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm({
        businessName: s.general.businessName,
        contactNumber: s.general.contactNumber,
        email: s.general.email,
        address: s.general.address,
        currency: s.general.currency,
        timezone: s.general.timezone,
        logo: s.general.logo,
      });
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const s = await updateSettingsSection("general", form, version);
      setVersion(s.version);
      await refreshBranding();
      toast.success("General settings saved");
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
        <CardTitle className="text-base">General Settings</CardTitle>
        <CardDescription>Business information, logo, timezone, and currency.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Business logo</Label>
          <ImageUpload value={form.logo ?? undefined} onChange={(img) => setForm((f) => ({ ...f, logo: img ?? null }))} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="general-business-name">Business name</Label>
            <Input id="general-business-name" value={form.businessName} onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="general-contact-number">Contact number</Label>
            <Input id="general-contact-number" value={form.contactNumber} onChange={(e) => setForm((f) => ({ ...f, contactNumber: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="general-email">Email</Label>
            <Input id="general-email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="general-timezone">Timezone</Label>
            <Input id="general-timezone" value={form.timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="general-currency">Currency</Label>
            <Input id="general-currency" value={form.currency} disabled />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="general-address">Address</Label>
            <Textarea id="general-address" rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
          </div>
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