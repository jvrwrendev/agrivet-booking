import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ImageUpload } from "@/components/common/ImageUpload";
import { useAuth } from "@/hooks/useAuth";
import { updateProfile } from "@/features/auth/services/auth.service";

export function ProfileSection() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [contactNumber, setContactNumber] = useState(user?.contactNumber ?? "");
  const [avatar, setAvatar] = useState<string | undefined>(user?.avatar);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(user?.fullName ?? "");
    setEmail(user?.email ?? "");
    setContactNumber(user?.contactNumber ?? "");
    setAvatar(user?.avatar);
  }, [user]);

  const save = async () => {
    setSaving(true);
    try {
      await updateProfile({
        name: fullName.trim(),
        email: email.trim(),
        contactNumber: contactNumber.trim() || null,
        avatar: avatar ?? null,
      });
      await refreshUser?.();
      toast.success("Profile updated");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">My Profile</CardTitle>
        <CardDescription>Update your personal account details and profile picture.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
          <div className="space-y-1.5">
            <Label>Profile image</Label>
            <ImageUpload value={avatar} onChange={(img) => setAvatar(img)} />
          </div>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-full-name">Full name</Label>
                <Input id="profile-full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-email">Email</Label>
                <Input id="profile-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-contact-number">Contact number</Label>
                <Input id="profile-contact-number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="+63 9XX XXX XXXX" autoComplete="tel" />
              </div>
            </div>
            <Separator />
            <div className="flex justify-end">
              <Button onClick={save} disabled={saving} aria-busy={saving}>
                <Save className="h-4 w-4" aria-hidden />
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}