import { useEffect, useState } from "react";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AddressSelector } from "@/components/common/AddressSelector";
import { useBranchesStore } from "../hooks/useBranchesStore";
import type { Branch } from "@/types/branch";

export function BranchEditDialog({ branch, onOpenChange }: { branch: Branch | null; onOpenChange: (open: boolean) => void }) {
  const { updateBranch } = useBranchesStore();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "", code: "", email: "", manager: "", contactNumber: "", status: "active" as Branch["status"], password: "",
  });
  const [addressParts, setAddressParts] = useState(branch?.addressParts);

  useEffect(() => {
    if (!branch) return;
    setForm({ name: branch.name, code: branch.code, email: branch.email, manager: branch.manager, contactNumber: branch.contactNumber, status: branch.status, password: "" });
    setAddressParts(branch.addressParts);
  }, [branch]);

  if (!branch || !addressParts) return null;

  const submit = async () => {
    setSaving(true);
    try {
      await updateBranch(branch.id, { ...form, addressParts });
      onOpenChange(false);
    } catch {
      // Store displays the API error.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!branch} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Edit branch</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Manager</Label><Input value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Contact number</Label><Input value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Branch["status"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent></Select></div>
          <div className="space-y-3 sm:col-span-2"><Label>Address</Label><AddressSelector value={addressParts} onChange={setAddressParts} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit} disabled={saving || !form.name.trim() || !form.code.trim()}>{saving ? "Saving..." : "Save changes"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}