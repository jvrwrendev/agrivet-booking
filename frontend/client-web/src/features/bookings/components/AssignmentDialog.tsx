import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ClipboardList, UserCheck, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/permissions";
import type { AuthUser } from "@/types/auth";

export interface AssignmentTarget {
  reference: string;
  details: string;
  assignedAdminId?: string | null;
  assignedAdminName?: string | null;
  assignedByName?: string | null;
  assignmentDate?: string | null;
}

interface AssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: AssignmentTarget;
  admins: AuthUser[];
  currentUser: AuthUser;
  onAssign: (
    admin: Pick<AuthUser, "id" | "fullName">,
    by: Pick<AuthUser, "id" | "fullName">
  ) => void;
}

export function AssignmentDialog({
  open,
  onOpenChange,
  target,
  admins,
  currentUser,
  onAssign,
}: AssignmentDialogProps) {
  const activeAdmins = useMemo(
    () =>
      admins.filter(
        (a) =>
          (a.role === "ADMIN" || a.role === "SUPER_ADMIN") &&
          a.status === "active" &&
          a.id !== currentUser.id
      ),
    [admins, currentUser.id]
  );
  const initialAdminId =
    target.assignedAdminId ??
    activeAdmins.find((a) => a.id !== target.assignedAdminId)?.id ??
    activeAdmins[0]?.id ??
    "";

  const [selectedAdminId, setSelectedAdminId] = useState<string>(initialAdminId);
  const [confirmReassignOpen, setConfirmReassignOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedAdminId(initialAdminId);
      setConfirmReassignOpen(false);
    }
  }, [open, initialAdminId]);

  const isReassign = Boolean(target.assignedAdminId);

  const resolveSelectedAdmin = (): Pick<AuthUser, "id" | "fullName"> | null => {
    if (selectedAdminId === currentUser.id) {
      return { id: currentUser.id, fullName: currentUser.fullName };
    }
    const admin = activeAdmins.find((a) => a.id === selectedAdminId);
    return admin ? { id: admin.id, fullName: admin.fullName } : null;
  };

  const submitAssignment = () => {
    const admin = resolveSelectedAdmin();
    if (!admin) return;
    onAssign(admin, { id: currentUser.id, fullName: currentUser.fullName });
    setConfirmReassignOpen(false);
    onOpenChange(false);
  };

  const handleAssignToMe = () => {
    setSelectedAdminId(currentUser.id);
    if (isReassign) {
      setConfirmReassignOpen(true);
      return;
    }
    onAssign(
      { id: currentUser.id, fullName: currentUser.fullName },
      { id: currentUser.id, fullName: currentUser.fullName }
    );
    onOpenChange(false);
  };

  const handleConfirm = () => {
    if (isReassign) {
      setConfirmReassignOpen(true);
      return;
    }
    submitAssignment();
  };

  const selectedAdmin = activeAdmins.find((a) => a.id === selectedAdminId);

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
        <DialogHeader className="border-b bg-muted/20 px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background text-primary">
              {isReassign ? <UserCheck className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-lg font-semibold tracking-tight">
                {isReassign ? "Reassign order" : "Assign order"}
              </DialogTitle>
              <DialogDescription className="text-sm leading-5">
                {isReassign
                  ? "Choose a new admin to handle this order before it is accepted."
                  : "Choose an admin to review and process this order."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                <ClipboardList className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">{target.reference}</p>
                  <Badge variant="muted" className="font-medium">
                    {isReassign ? "Assigned" : "Ready to assign"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{target.details}</p>
              </div>
            </div>
          </div>

          {isReassign && target.assignedAdminName && (
            <div className="rounded-xl border border-amber-200/70 bg-amber-50/60 px-4 py-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800/80">
                Currently assigned to
              </p>
              <div className="mt-2 flex items-center gap-3">
                <Avatar className="h-8 w-8 border border-amber-200 bg-background">
                  <AvatarFallback className="text-xs">{initials(target.assignedAdminName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{target.assignedAdminName}</p>
                  {target.assignedByName && (
                    <p className="text-xs text-muted-foreground">
                      Assigned by {target.assignedByName}
                      {target.assignmentDate && ` · ${new Date(target.assignmentDate).toLocaleString()}`}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Label
                htmlFor="assignment-admin"
                className="text-sm font-medium text-foreground"
              >
                Assign to admin
              </Label>
              <span className="text-xs text-muted-foreground">System Admin action</span>
            </div>

            <Select value={selectedAdminId} onValueChange={setSelectedAdminId}>
              <SelectTrigger id="assignment-admin" className="h-11 bg-background">
                <SelectValue placeholder="Select an admin" />
              </SelectTrigger>
              <SelectContent>
                {activeAdmins.length > 0 ? (
                  activeAdmins.map((a) => (
                    <SelectItem key={a.id} value={a.id} className="py-2.5">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs">{initials(a.fullName)}</AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col text-left">
                          <span className="truncate text-sm font-medium">{a.fullName}</span>
                          <span className="truncate text-xs text-muted-foreground">{a.email}</span>
                        </div>
                      </div>
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="__none" disabled>
                    No other active admins available
                  </SelectItem>
                )}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                or
              </span>
              <Separator className="flex-1" />
            </div>

            <Button
              type="button"
              variant="outline"
              className="h-auto w-full justify-between gap-3 rounded-xl px-4 py-3"
              onClick={handleAssignToMe}
            >
              <span className="flex items-center gap-3 text-left">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs">{initials(currentUser.fullName)}</AvatarFallback>
                </Avatar>
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-foreground">Assign to me</span>
                  <span className="text-xs text-muted-foreground">
                    {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
                  </span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Button>
          </div>

          {selectedAdmin && (
            <div className="rounded-xl border bg-muted/20 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Assignment preview
              </p>
              <div className="mt-3 flex items-center gap-3">
                <Avatar className="h-9 w-9 border bg-background">
                  <AvatarFallback>{initials(selectedAdmin.fullName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{selectedAdmin.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">{selectedAdmin.email}</p>
                </div>
                <Badge variant="default" className="shrink-0">Selected</Badge>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t bg-muted/10 px-6 py-4 sm:justify-between">
          <p className="hidden text-xs text-muted-foreground sm:block">
            The selected admin will be notified.
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button className="flex-1 sm:flex-none" onClick={handleConfirm} disabled={!selectedAdmin}>
              {isReassign ? "Reassign order" : "Assign order"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <ConfirmDialog
      open={confirmReassignOpen}
      onOpenChange={setConfirmReassignOpen}
      title="Reassign order?"
      description={`This will reassign ${target.reference} to ${
        selectedAdminId === currentUser.id
          ? currentUser.fullName
          : selectedAdmin?.fullName ?? "the selected admin"
      }. The current assignment will be replaced.`}
      confirmText="Reassign"
      onConfirm={submitAssignment}
    />
    </>
  );
}
