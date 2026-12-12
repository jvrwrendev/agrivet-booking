import { colors } from "@/theme";
import React, { useState } from "react";
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Mail,
  Phone,
  UserRound,
} from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { validateEmail, normalizeAddress, formatAddress } from "@/lib/utils";
import { pickProfileImage } from "@/lib/image-picker";
import { isMindanaoRegion } from "@/lib/psgc-api";
import type { AddressParts, Coordinates } from "@/types/auth";
import { AddressMethodSelector } from "@/components/shared/address-method-selector";
import type { ProfileStackParamList } from "@/app/navigation/types";
import { ScreenHeader } from "@/components/shared/screen-header";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Divider } from "@/components/ui/divider";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";

export function ProfileEditScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<ProfileStackParamList>>();
  const { user, updateProfile } = useAuth();
  const { label } = useRole();

  const [form, setForm] = useState({
    fullName: user?.fullName ?? "",
    email: user?.email ?? "",
    contactNumber: user?.contactNumber ?? "",
  });
  const [addressParts, setAddressParts] = useState<AddressParts>(
    normalizeAddress(user?.addressParts)
  );
  const [coordinates, setCoordinates] = useState<Coordinates | null>(
    user?.latitude != null && user?.longitude != null
      ? { latitude: user.latitude, longitude: user.longitude }
      : null
  );
  const [avatar, setAvatar] = useState<string | undefined>(user?.avatar);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError =
    submitted && !form.fullName.trim() ? "Full name is required." : undefined;
  const emailError = submitted ? validateEmail(form.email) : undefined;
  const contactError =
    submitted && !form.contactNumber.trim()
      ? "Contact number is required."
      : undefined;

  const addressComplete =
    Boolean(addressParts.street.trim()) &&
    Boolean(addressParts.barangay.name.trim()) &&
    Boolean(addressParts.city.name.trim()) &&
    Boolean(addressParts.province.name.trim()) &&
    Boolean(addressParts.region.name.trim()) &&
    isMindanaoRegion(addressParts.region);

  const addressError =
    submitted && !addressComplete
      ? "Complete the address and select a region within Mindanao."
      : undefined;

  const onPickAvatar = async () => {
    if (pickingImage) return;
    setError(null);
    setPickingImage(true);
    try {
      const result = await pickProfileImage();
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.dataUrl) setAvatar(result.dataUrl);
    } finally {
      setPickingImage(false);
    }
  };

  const onSave = async () => {
    if (saving || saved) return;
    setSubmitted(true);
    setError(null);

    if (
      !form.fullName.trim() ||
      validateEmail(form.email) ||
      !form.contactNumber.trim() ||
      !addressComplete
    ) {
      Keyboard.dismiss();
      return;
    }

    setSaving(true);
    const result = await updateProfile({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      contactNumber: form.contactNumber.trim(),
      address: formatAddress(addressParts),
      addressParts: {
        ...addressParts,
        purok: addressParts.purok.trim() || "Not specified",
      },
      coordinates,
      avatar,
    });
    setSaving(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update your account.");
      return;
    }
    setSaved(true);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <ScreenHeader
            title="Update Account"
            subtitle="Keep your profile and contact details up to date"
          />

          {/* Status Messages */}
          {saved ? (
            <View className="mb-5 flex-row items-center gap-3 rounded-2xl border border-success/30 bg-primary-light p-4">
              <CheckCircle2 size={18} color={colors.primary} />
              <Text
                variant="small"
                tone="success"
                weight="medium"
                className="flex-1 leading-5"
              >
                Account updated successfully! Redirecting...
              </Text>
            </View>
          ) : error ? (
            <View className="mb-5 flex-row items-center gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4">
              <AlertCircle size={18} color={colors.error} />
              <Text
                variant="small"
                tone="danger"
                weight="medium"
                className="flex-1 leading-5"
              >
                {error}
              </Text>
            </View>
          ) : null}

          {/* Form Controls Container */}
          <Card className="gap-4 rounded-2xl border-0 bg-transparent p-0">
            <View className="gap-2">
              <Text variant="small" weight="medium">
                Profile image
              </Text>
              <View className="flex-row items-center gap-3">
                <Pressable
                  onPress={onPickAvatar}
                  accessibilityRole="button"
                  accessibilityLabel="Choose profile image"
                  className="h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-dashed border-border bg-secondary/40"
                >
                  {avatar ? (
                    <Image source={{ uri: avatar }} className="h-full w-full" resizeMode="cover" />
                  ) : (
                    <Camera size={22} color={colors.textSecondary} />
                  )}
                </Pressable>
                <View className="flex-1 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={onPickAvatar}
                    label={avatar ? "Change image" : "Upload image"}
                    leftIcon={<Camera size={16} color={colors.textSecondary} />}
                  />
                  {avatar ? (
                    <Pressable onPress={() => setAvatar(undefined)} accessibilityRole="button" accessibilityLabel="Remove profile image">
                      <Text variant="small" tone="danger">Remove</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            <Input
              label="Full Name"
              size="control"
              value={form.fullName}
              onChangeText={(v) => setForm({ ...form, fullName: v })}
              error={nameError}
              placeholder="Juan Dela Cruz"
              leftIcon={
                <UserRound size={18} className="text-muted-foreground" />
              }
              autoCapitalize="words"
              returnKeyType="next"
            />

            <Input
              label="Email Address"
              size="control"
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
              error={emailError}
              placeholder="name@agrivet.ph"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              leftIcon={<Mail size={18} className="text-muted-foreground" />}
            />

            <Input
              label="Contact Number"
              size="control"
              value={form.contactNumber}
              onChangeText={(v) => setForm({ ...form, contactNumber: v })}
              error={contactError}
              placeholder="+63 917 000 0000"
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              leftIcon={<Phone size={18} className="text-muted-foreground" />}
            />

            <View className="gap-1.5">
              <Text variant="label" tone="muted" className="text-xs font-semibold uppercase tracking-wide">
                Address
              </Text>
              <AddressMethodSelector
                value={addressParts}
                onChange={setAddressParts}
                coordinates={coordinates}
                onCoordinatesChange={setCoordinates}
                disabled={saving || saved}
              />
              {addressError ? (
                <Text variant="small" tone="danger">
                  {addressError}
                </Text>
              ) : null}
            </View>
          </Card>

          {/* Read-Only Meta Details */}
          <Text
            variant="label"
            tone="muted"
            className="mb-2 mt-6 px-1 uppercase text-xs font-semibold tracking-wider"
          >
            System Account Details
          </Text>
          <Card className="gap-3 p-4 border border-border rounded-2xl">
            <View className="flex-row items-center justify-between">
              <Text variant="small" tone="muted">
                Username
              </Text>
              <Text
                variant="small"
                weight="semibold"
                className="text-foreground"
              >
                {user?.username ?? "—"}
              </Text>
            </View>

            <Divider className="bg-border/40" />

            <View className="flex-row items-center justify-between">
              <Text variant="small" tone="muted">
                Role
              </Text>
              <Text
                variant="small"
                weight="semibold"
                className="text-foreground"
              >
                {label || "—"}
              </Text>
            </View>

            <Divider className="bg-border/40" />

            <View className="flex-row items-center justify-between">
              <Text variant="small" tone="muted">
                Account ID
              </Text>
              <Text
                variant="small"
                weight="semibold"
                className="font-mono text-xs text-muted-foreground"
              >
                {user?.agentId ?? user?.branchId ?? user?.id ?? "—"}
              </Text>
            </View>
          </Card>
        </ScrollView>

        {/* Form Actions (pinned to bottom) */}
        <View className="border-t border-border bg-transparent px-4 pb-3 pt-4">
          <Button
            label={saved ? "Saved" : "Save changes"}
            variant="primary"
            size="lg"
            fullWidth
            loading={saving}
            onPress={() => {
              void onSave();
            }}
          />

          <View className="mt-3">
            <Button
              label="Cancel"
              variant="outline"
              size="lg"
              fullWidth
              className="bg-transparent"
              disabled={saving || saved}
              onPress={() => navigation.goBack()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
      <LoadingOverlay
        visible={saving || saved || pickingImage}
        message={
          pickingImage
            ? "Uploading image..."
            : saving
              ? "Saving your changes..."
              : "Changes saved"
        }
        success={saved}
        successMessage="Changes saved"
        onSuccessComplete={() => {
          setSaved(false);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
}
