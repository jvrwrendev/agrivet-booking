import { useEffect, useState } from "react";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AddressSelector } from "@/components/common/AddressSelector";
import { useCustomersStore } from "../hooks/useCustomersStore";
import { useAgentsStore } from "@/features/agents/hooks/useAgentsStore";
import type { Customer } from "@/types/customer";

export function CustomerEditDialog({ customer, onOpenChange }: { customer: Customer | null; onOpenChange: (open: boolean) => void }) {
  const { updateCustomer } = useCustomersStore();
  const { agents } = useAgentsStore();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fullName: "", contactNumber: "", gender: "", assignedAgentId: "", notes: "", status: "active" as Customer["status"] });
  const [addressParts, setAddressParts] = useState(customer?.addressParts);

  useEffect(() => {
    if (!customer) return;
    setForm({ fullName: customer.fullName, contactNumber: customer.contactNumber, gender: customer.gender, assignedAgentId: customer.assignedAgentId, notes: customer.notes, status: customer.status });
    setAddressParts(customer.addressParts);
  }, [customer]);

  if (!customer || !addressParts) return null;

  const submit = async () => {
    setSaving(true);
    try {
      await updateCustomer(customer.id, { ...form, addressParts });
      onOpenChange(false);
    } catch {
      // Store displays the API error.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!customer} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Edit customer</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Full name</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Contact number</Label><Input value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Gender</Label><Input value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Assigned agent</Label><Select value={form.assignedAgentId || "unassigned"} onValueChange={(v) => setForm({ ...form, assignedAgentId: v === "unassigned" ? "" : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unassigned">Unassigned</SelectItem>{agents.map((a) => <SelectItem key={a.id} value={a.id}>{a.fullName}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Customer["status"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="space-y-3 sm:col-span-2"><Label>Address</Label><AddressSelector value={addressParts} onChange={setAddressParts} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit} disabled={saving || !form.fullName.trim() || !form.contactNumber.trim()}>{saving ? "Saving..." : "Save changes"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}