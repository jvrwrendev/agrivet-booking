import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getSettings, updateSettingsSection } from "../services/settings.service";

export function AppearanceSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(1);
  const [form, setForm] = useState({ theme: "light" as "light" | "dark" | "system", sidebarCollapsed: false, compactMode: false });

  const load = async () => {
    setLoading(true);
    try {
      const s = await getSettings();
      setVersion(s.version);
      setForm(s.appearance);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const applyTheme = (theme: string) => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = theme === "dark" || (theme === "system" && prefersDark);
    root.classList.toggle("dark", isDark);
  };

  const save = async () => {
    setSaving(true);
    try {
      const s = await updateSettingsSection("appearance", form, version);
      setVersion(s.version);
      applyTheme(form.theme);
      toast.success("Appearance settings saved");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save (super admin required)");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    applyTheme(form.theme);
  }, [form.theme]);

  if (loading) return <div className="text-sm text-muted-foreground">Loading…</div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Appearance</CardTitle>
        <CardDescription>Theme and sidebar preferences (super admin only).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Theme</Label>
          <Select value={form.theme} onValueChange={(v) => setForm((f) => ({ ...f, theme: v as any }))}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Light</SelectItem>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="system">System</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3">
          <div>
            <Label className="text-sm font-medium">Collapse sidebar by default</Label>
          </div>
          <Switch checked={form.sidebarCollapsed} onCheckedChange={(v) => setForm((f) => ({ ...f, sidebarCollapsed: v }))} />
        </div>
        <div className="flex items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3">
          <div>
            <Label className="text-sm font-medium">Compact mode</Label>
          </div>
          <Switch checked={form.compactMode} onCheckedChange={(v) => setForm((f) => ({ ...f, compactMode: v }))} />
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