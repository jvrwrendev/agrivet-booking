import { CalendarDays, Mail, Phone, ShieldCheck, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getStatusVariant } from "@/lib/status";
import { ROLE_LABELS } from "@/lib/permissions";
import { formatDateTime, initials } from "@/lib/utils";
import type { AuthUser } from "@/types/auth";
import { formatStatus } from "../lib/user-mapper";

interface UserDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AuthUser | null;
}

function Detail({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-card px-3 py-2.5">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground break-words">{value}</p>
      </div>
    </div>
  );
}

export function UserDetailsDialog({ open, onOpenChange, user }: UserDetailsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>User Details</DialogTitle>
          <DialogDescription>View account information for this user.</DialogDescription>
        </DialogHeader>

        {user && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-xl border bg-muted/20 p-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={user.avatar} alt={user.fullName} />
                <AvatarFallback>{initials(user.fullName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <p className="truncate text-lg font-semibold text-foreground">{user.fullName}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={user.role === "SUPER_ADMIN" ? "default" : "secondary"}>
                    <ShieldCheck className="mr-1 h-3 w-3" aria-hidden />
                    {ROLE_LABELS[user.role]}
                  </Badge>
                  <StatusBadge variant={getStatusVariant(user.status)} label={formatStatus(user.status)} />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Detail label="Email" value={user.email} icon={<Mail className="h-4 w-4" aria-hidden />} />
              <Detail label="Contact Number" value={user.contactNumber || "—"} icon={<Phone className="h-4 w-4" aria-hidden />} />
              <Detail label="Role" value={ROLE_LABELS[user.role]} icon={<ShieldCheck className="h-4 w-4" aria-hidden />} />
              <Detail label="Created" value={formatDateTime(user.createdAt)} icon={<CalendarDays className="h-4 w-4" aria-hidden />} />
              <div className="sm:col-span-2">
                <Detail label="User ID" value={user.id} icon={<UserRound className="h-4 w-4" aria-hidden />} />
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
