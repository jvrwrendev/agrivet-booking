import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  CheckCircle2,
  Eye,
  MoreHorizontal,
  RotateCcw,
  XCircle,
} from "lucide-react";

import type { AccountStatus } from "@/types/auth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";

interface AccountApprovalActionsProps {
  targetName: string;
  status: AccountStatus;
  canManage: boolean;
  onChangeStatus: (status: AccountStatus, reason?: string) => Promise<void>;
  viewHref?: string;
  extraItems?: ReactNode;
  /** Show explicit Approve/Reject buttons for pending registrations. */
  inlineApproval?: boolean;
}

function isApprovedLike(status: AccountStatus): boolean {
  return status === "approved" || status === "active";
}

export function AccountApprovalActions({
  targetName,
  status,
  canManage,
  onChangeStatus,
  viewHref,
  extraItems,
  inlineApproval = false,
}: AccountApprovalActionsProps) {
  const [confirmAction, setConfirmAction] = useState<
    "approve" | "reactivate" | null
  >(null);
  const [reasonAction, setReasonAction] = useState<
    "decline" | "suspend" | null
  >(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canApprove = status === "pending" || status === "declined";
  const canDecline = status === "pending";
  const canSuspend = isApprovedLike(status);
  const canReactivate = status === "suspended";

  const hasApprovalActions =
    canManage && (canApprove || canDecline || canSuspend || canReactivate);
  const showInlineApproval = inlineApproval && canManage && status === "pending";

  const runStatusChange = async (
    nextStatus: AccountStatus,
    nextReason?: string,
  ) => {
    setSubmitting(true);
    try {
      await onChangeStatus(nextStatus, nextReason);
      setConfirmAction(null);
      setReasonAction(null);
      setReason("");
      setReasonError(null);
    } finally {
      setSubmitting(false);
    }
  };

  const openReasonDialog = (action: "decline" | "suspend") => {
    setReason("");
    setReasonError(null);
    setReasonAction(action);
  };

  const confirmReason = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError("A reason is required.");
      return;
    }
    if (!reasonAction) return;
    await runStatusChange(
      reasonAction === "decline" ? "declined" : "suspended",
      trimmed,
    );
  };

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        {showInlineApproval ? (
          <>
            <Button size="sm" onClick={() => setConfirmAction("approve")}>
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Approve
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => openReasonDialog("decline")}
            >
              <XCircle className="h-4 w-4" aria-hidden />
              Reject
            </Button>
          </>
        ) : null}
        <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="iconSm"
            aria-label={`Actions for ${targetName}`}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {viewHref ? (
            <DropdownMenuItem asChild>
              <Link to={viewHref}>
                <Eye className="h-4 w-4" aria-hidden />
                View details
              </Link>
            </DropdownMenuItem>
          ) : null}

          {hasApprovalActions && viewHref ? <DropdownMenuSeparator /> : null}

          {canManage && canApprove && !showInlineApproval ? (
            <DropdownMenuItem onSelect={() => setConfirmAction("approve")}>
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              Approve registration
            </DropdownMenuItem>
          ) : null}

          {canManage && canDecline && !showInlineApproval ? (
            <DropdownMenuItem
              onSelect={() => openReasonDialog("decline")}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <XCircle className="h-4 w-4" aria-hidden />
              Decline registration
            </DropdownMenuItem>
          ) : null}

          {canManage && canSuspend ? (
            <DropdownMenuItem
              onSelect={() => openReasonDialog("suspend")}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Ban className="h-4 w-4" aria-hidden />
              Suspend account
            </DropdownMenuItem>
          ) : null}

          {canManage && canReactivate ? (
            <DropdownMenuItem onSelect={() => setConfirmAction("reactivate")}>
              <RotateCcw className="h-4 w-4" aria-hidden />
              Reactivate account
            </DropdownMenuItem>
          ) : null}

          {extraItems}
        </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={
          confirmAction === "approve"
            ? "Approve registration"
            : "Reactivate account"
        }
        description={
          confirmAction === "approve"
            ? `${targetName} will be approved and allowed to sign in and use the application.`
            : `${targetName} will be reactivated and allowed to sign in again.`
        }
        confirmText={
          submitting
            ? "Saving…"
            : confirmAction === "approve"
              ? "Approve"
              : "Reactivate"
        }
        onConfirm={async () => {
          if (!confirmAction) return;
          await runStatusChange("approved");
        }}
      />

      <Dialog
        open={reasonAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setReasonAction(null);
            setReason("");
            setReasonError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reasonAction === "decline"
                ? "Decline registration"
                : "Suspend account"}
            </DialogTitle>
            <DialogDescription>
              {reasonAction === "decline"
                ? `Provide a reason for declining ${targetName}'s registration. This will restrict their access.`
                : `Provide a reason for suspending ${targetName}. Their active sessions will be revoked immediately.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="account-status-reason">Reason</Label>
            <Textarea
              id="account-status-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError(null);
              }}
              placeholder={
                reasonAction === "decline"
                  ? "e.g. Incomplete or invalid registration details"
                  : "e.g. Policy violation or account under review"
              }
              rows={4}
              maxLength={500}
              aria-invalid={!!reasonError}
            />
            {reasonError ? (
              <Alert variant="destructive">
                <AlertDescription>{reasonError}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReasonAction(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void confirmReason()}
              disabled={submitting}
            >
              {submitting
                ? "Saving…"
                : reasonAction === "decline"
                  ? "Decline registration"
                  : "Suspend account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
