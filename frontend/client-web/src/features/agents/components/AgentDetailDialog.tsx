import { Mail, MapPin, Phone } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getStatusVariant, humanize } from "@/lib/status";
import { DescriptionList } from "@/components/common/DescriptionList";
import { useCustomersStore } from "@/features/customers/hooks/useCustomersStore";
import { useBookingsStore } from "@/features/bookings/hooks/useBookingsStore";
import { formatDate, initials } from "@/lib/utils";
import type { Agent } from "@/types/agent";

interface Props {
  agent: Agent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AgentDetailDialog({ agent, open, onOpenChange }: Props) {
  const { customers } = useCustomersStore();
  const { bookings } = useBookingsStore();

  if (!agent) return null;

  const agentCustomers = customers.filter((c) => c.assignedAgentId === agent.id);
  const agentBookings = bookings.filter((b) => b.agentId === agent.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{agent.fullName}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Agent Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <Avatar className="h-14 w-14">
                  <AvatarFallback>{initials(agent.fullName)}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="text-base font-semibold">{agent.fullName}</div>
                  <StatusBadge variant={getStatusVariant(agent.status)} label={humanize(agent.status)} />
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" />{agent.email}</div>
                <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" />{agent.contactNumber || "—"}</div>
                <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{agent.address || "—"}</div>
              </div>
              <Separator />
              <DescriptionList
                items={[
                  { label: "Date joined", value: formatDate(agent.dateJoined) },
                  { label: "Total bookings", value: String(agentBookings.length) },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Overview</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between"><span className="text-muted-foreground">Assigned customers</span><span className="font-medium">{agentCustomers.length}</span></div>
              <div className="flex items-center justify-between"><span className="text-muted-foreground">Bookings</span><span className="font-medium">{agentBookings.length}</span></div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}