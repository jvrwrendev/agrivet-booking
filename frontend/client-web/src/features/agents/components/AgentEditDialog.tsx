import { useEffect, useState } from "react";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AddressSelector } from "@/components/common/AddressSelector";
import { useAgentsStore } from "../hooks/useAgentsStore";
import type { Agent } from "@/types/agent";

export function AgentEditDialog({ agent, onOpenChange }: { agent: Agent | null; onOpenChange: (open: boolean) => void }) {
  const { updateAgent } = useAgentsStore();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", contactNumber: "", status: "active" as Agent["status"], password: "", confirmPassword: "" });
  const [addressParts, setAddressParts] = useState(agent?.addressParts);

  useEffect(() => {
    if (!agent) return;
    setForm({ fullName: agent.fullName, email: agent.email, contactNumber: agent.contactNumber, status: agent.status, password: "", confirmPassword: "" });
    setAddressParts(agent.addressParts);
  }, [agent]);

  if (!agent || !addressParts) return null;

  const submit = async () => {
    setSaving(true);
    try {
      await updateAgent(agent.id, { ...form, addressParts });
      onOpenChange(false);
    } catch {
      // Store displays the API error.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!agent} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Edit agent</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Full name</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Contact number</Label><Input value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Agent["status"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem><SelectItem value="suspended">Suspended</SelectItem></SelectContent></Select></div>
          <div className="space-y-1.5"><Label>New password (optional)</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div className="space-y-3 sm:col-span-2"><Label>Address</Label><AddressSelector value={addressParts} onChange={setAddressParts} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit} disabled={saving || !form.fullName.trim() || !form.email.trim()}>{saving ? "Saving..." : "Save changes"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}