import { MapPin, Phone, User } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getStatusVariant, humanize } from "@/lib/status";
import { DescriptionList } from "@/components/common/DescriptionList";
import { formatCurrency, formatDate, initials } from "@/lib/utils";
import type { Customer } from "@/types/customer";

interface Props {
  customer: Customer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CustomerDetailDialog({ customer, open, onOpenChange }: Props) {
  if (!customer) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{customer.fullName}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Customer Information</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <Avatar className="h-14 w-14"><AvatarFallback>{initials(customer.fullName)}</AvatarFallback></Avatar>
                <div>
                  <div className="text-base font-semibold">{customer.fullName}</div>
                  <StatusBadge variant={getStatusVariant(customer.status)} label={humanize(customer.status)} />
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" />{customer.contactNumber || "—"}</div>
                <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{customer.address || "—"}</div>
                <div className="flex items-start gap-2"><User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span>Assigned agent: {customer.assignedAgentName || "Unassigned"}</span></div>
              </div>
              <Separator />
              <DescriptionList items={[
                { label: "Registered", value: formatDate(customer.registeredDate) },
                { label: "Total bookings", value: String(customer.totalBookings) },
                { label: "Total purchases", value: formatCurrency(customer.totalPurchases) },
              ]} />
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}