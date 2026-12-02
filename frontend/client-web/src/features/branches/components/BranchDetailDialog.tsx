import { useState } from "react";
import { Mail, MapPin, Phone, Trash2 } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getStatusVariant, humanize } from "@/lib/status";
import { DescriptionList } from "@/components/common/DescriptionList";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useBranchesStore } from "../hooks/useBranchesStore";
import { formatDate, formatNumber } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import type { Branch } from "@/types/branch";

interface Props {
  branch: Branch | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BranchDetailDialog({ branch, open, onOpenChange }: Props) {
  const { can } = usePermissions();
  const { deleteBranch } = useBranchesStore();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

  if (!branch) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-4 pr-8">
            <span>{branch.name}</span>
            {can("branches.manage") && (
              <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Branch Details</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-light text-base font-semibold text-primary-dark">
                  {branch.code.replace("AGR-", "")}
                </div>
                <div>
                  <div className="text-base font-semibold">{branch.name}</div>
                  <StatusBadge variant={getStatusVariant(branch.status)} label={humanize(branch.status)} />
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" />{branch.address || "—"}</div>
                <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" />{branch.contactNumber || "—"}</div>
                <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" />{branch.email}</div>
              </div>
              <Separator />
              <DescriptionList items={[
                { label: "Manager", value: branch.manager || "—" },
                { label: "Established", value: formatDate(branch.createdAt) },
              ]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Quick Stats</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Products" value={formatNumber(branch.totalProducts)} />
              <Row label="Stock units" value={formatNumber(branch.totalStock)} />
            </CardContent>
          </Card>
        </div>

        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="Delete branch"
          description={`Delete ${branch.name}? This will permanently delete the branch and its associated inventory records, inventory transactions, bookings, and branch orders. This action cannot be undone.`}
          confirmText={deletePending ? "Deleting..." : "Delete"}
          destructive
          onConfirm={async () => {
            setDeletePending(true);
            try {
              await deleteBranch(branch.id);
              setDeleteOpen(false);
              onOpenChange(false);
            } catch {
              // Store surfaces the error.
            } finally {
              setDeletePending(false);
            }
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium">{value}</span></div>;
}