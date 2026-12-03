import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";

import { FormDialog } from "@/components/common/FormDialog";
import { ApiError } from "@/lib/api-client";
import type { AuthUser } from "@/types/auth";
import { UserForm } from "./UserForm";
import { useUsersStore } from "../hooks/useUsersStore";

interface UserEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AuthUser | null;
}

export function UserEditDialog({ open, onOpenChange, user }: UserEditDialogProps) {
  const { editUser } = useUsersStore();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setSubmitError(null);
  }, [open, user?.id]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit admin account"
      description={user ? `Update details for ${user.fullName}.` : "Update admin account details."}
      icon={<Pencil className="h-4 w-4" aria-hidden />}
      formId="user-edit-form"
      submitLabel="Save changes"
      submitting={submitting}
      hint="Fields marked with * are required."
    >
      {open && user && (
        <UserForm
          key={user.id}
          initial={user}
          formId="user-edit-form"
          hideFooter
          submitting={submitting}
          submitError={submitError}
          onSubmit={async (data) => {
            setSubmitting(true);
            setSubmitError(null);
            try {
              await editUser(user.id, data);
              onOpenChange(false);
            } catch (error) {
              setSubmitError(
                error instanceof ApiError ? error.message : "Could not save the changes.",
              );
            } finally {
              setSubmitting(false);
            }
          }}
          onCancel={() => onOpenChange(false)}
        />
      )}
    </FormDialog>
  );
}
