import { colors, radius } from "@/theme";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronDown,
  MapPin,
  Pencil,
  Phone,
  Receipt,
  UserRound,
  X,
} from "lucide-react-native";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { useAuth } from "@/hooks/use-auth";
import {
  getCustomerForAgent,
  updateCustomerForAgent,
} from "@/services/customer.service";
import { ApiError } from "@/lib/api-client";
import { isMindanaoRegion } from "@/lib/psgc-api";
import { formatAddress, formatCurrency } from "@/lib/utils";
import type { AddressParts, Coordinates } from "@/types/auth";
import type { Customer } from "@/types/customer";
import { AddressMethodSelector } from "@/components/shared/address-method-selector";
import { ScreenHeader } from "@/components/shared/screen-header";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { AgentStackParamList } from "@/app/navigation/types";
import { BottomSheet, BottomSheetOption } from "@/components/shared/bottom-sheet";

const EMPTY_ADDRESS: AddressParts = {
  street: "",
  purok: "",
  barangay: { code: "", name: "" },
  city: { code: "", name: "" },
  province: { code: "", name: "" },
  region: { code: "", name: "" },
};

interface CustomerEditForm {
  fullName: string;
  contactNumber: string;
  gender: string;
  addressParts: AddressParts;
  coordinates: Coordinates | null;
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-start gap-3 py-2.5 border-b bg-card/50">
      <View className="mt-0.5 h-8 w-8 items-center justify-center rounded-full bg-card">
        {icon}
      </View>
      <View className="flex-1">
        <Text variant="small" tone="muted">
          {label}
        </Text>
        <Text weight="medium" className="mt-0.5 leading-none">
          {value}
        </Text>
      </View>
    </View>
  );
}

export function CustomerDetailScreen() {
  const route = useRoute<RouteProp<AgentStackParamList, "CustomerDetail">>();
  const { user } = useAuth();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [form, setForm] = useState<CustomerEditForm>({
    fullName: "",
    contactNumber: "",
    gender: "",
    addressParts: EMPTY_ADDRESS,
    coordinates: null,
  });

  const agentId = user?.agentId ?? "";
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const fetchCustomer = async () => {
      setLoading(true);
      setError(null);
      try {
        const c = await getCustomerForAgent(route.params.customerId, agentId);
        if (cancelled) return;
        setCustomer(c);
        if (c) {
          setForm({
            fullName: c.fullName,
            contactNumber: c.contactNumber,
            gender: c.gender ?? "",
            addressParts: c.addressParts,
            coordinates: c.coordinates,
          });
        }
        if (!c) setError("Customer not found.");
      } catch {
        if (cancelled) return;
        setError("Failed to load customer.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchCustomer();
    return () => {
      cancelled = true;
    };
  }, [route.params.customerId, agentId, reloadKey]);

  const addressComplete =
    Boolean(form.addressParts.street.trim()) &&
    Boolean(form.addressParts.barangay.name.trim()) &&
    Boolean(form.addressParts.city.name.trim()) &&
    Boolean(form.addressParts.province.name.trim()) &&
    Boolean(form.addressParts.region.name.trim()) &&
    isMindanaoRegion(form.addressParts.region);

  const canSave =
    Boolean(form.fullName.trim()) &&
    Boolean(form.contactNumber.trim()) &&
    addressComplete &&
    !saving;

  const onSave = async () => {
    if (!canSave || !customer) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateCustomerForAgent(
        customer.id,
        {
          fullName: form.fullName.trim(),
          contactNumber: form.contactNumber.trim(),
          gender: form.gender || undefined,
          addressParts: {
            ...form.addressParts,
            street: form.addressParts.street.trim(),
            purok: form.addressParts.purok.trim() || "Not specified",
          },
          coordinates: form.coordinates,
        },
        agentId
      );
      if (updated) {
        setCustomer(updated);
        setEditing(false);
      } else {
        setError("Failed to update customer.");
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update customer."
      );
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    if (!customer) return;
    setError(null);
    setForm({
      fullName: customer.fullName,
      contactNumber: customer.contactNumber,
      gender: customer.gender ?? "",
      addressParts: customer.addressParts,
      coordinates: customer.coordinates,
    });
    setEditing(true);
  };

  const cancelEditing = () => {
    setError(null);
    if (customer) {
      setForm({
        fullName: customer.fullName,
        contactNumber: customer.contactNumber,
        gender: customer.gender ?? "",
        addressParts: customer.addressParts,
        coordinates: customer.coordinates,
      });
    }
    setEditing(false);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title={editing ? "Update Customer" : "Customer Details"}
          subtitle={editing ? "Edit customer information" : "Profile and booking overview"}
          bleedX={20}
          bleedTop={20}
          action={
            !loading && customer ? (
              <Pressable
                onPress={editing ? cancelEditing : startEditing}
                accessibilityRole="button"
                accessibilityLabel={editing ? "Cancel editing" : "Edit customer"}
                className="h-10 w-10 items-center justify-center rounded-full border border-border bg-transparent active:bg-secondary"
              >
                {editing ? (
                  <X size={18} color={colors.text} />
                ) : (
                  <Pencil size={18} color={colors.text} />
                )}
              </Pressable>
            ) : undefined
          }
        />

        {loading ? (
          <LoadingState label="Loading customer..." />
        ) : !customer && error ? (
          <ErrorState
            description={error ?? "Customer not found."}
            onRetry={() => setReloadKey((k) => k + 1)}
          />
        ) : customer ? (
          <>
            <Card className="mt-2 rounded-2xl border border-border/80 bg-card p-5">
              <View className="flex-row items-center gap-3">
                <View className="h-14 w-14 items-center justify-center rounded-full bg-card border border-border">
                  <UserRound size={26} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text className="text-[20px] font-bold leading-7 text-foreground" numberOfLines={2}>
                    {customer.fullName}
                  </Text>
                  <View className="mt-2 flex-row items-center gap-1.5">
                    <Badge
                      label={customer.status}
                      tone={customer.status === "active" ? "success" : "muted"}
                    />
                    {customer.gender ? (
                      <Text variant="small" tone="muted">
                        {customer.gender}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            </Card>

            {editing ? (
              <View className="mt-6 gap-4">
                <Text variant="label" tone="muted">
                  CUSTOMER INFORMATION
                </Text>

                <Input
                  label="Full name"
                  size="control"
                  value={form.fullName}
                  onChangeText={(fullName) => setForm({ ...form, fullName })}
                  placeholder="Juan Dela Cruz"
                  leftIcon={<UserRound size={18} className="text-muted-foreground" />}
                />
                <Input
                  label="Contact number"
                  size="control"
                  keyboardType="phone-pad"
                  value={form.contactNumber}
                  onChangeText={(contactNumber) =>
                    setForm({ ...form, contactNumber })
                  }
                  placeholder="+63 917 000 0000"
                  leftIcon={<Phone size={18} className="text-muted-foreground" />}
                />

                <View>
                  <Text variant="label" tone="muted" className="mb-2">
                    GENDER (OPTIONAL)
                  </Text>
                  <Pressable
                    onPress={() => {
                      if (!saving) setGenderOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Select gender"
                    disabled={saving}
                    style={{ borderRadius: radius.control }}
                    className={`h-control flex-row items-center justify-between border bg-card px-3 ${
                      saving ? "opacity-60" : ""
                    } border-field hover:border-field-hover active:border-field-focus`}
                  >
                    <Text
                      tone={form.gender ? "default" : "muted"}
                      className="flex-1 pr-2 text-[15px]"
                      numberOfLines={1}
                    >
                      {form.gender || "Select gender"}
                    </Text>
                    <ChevronDown size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View className="gap-1.5">
                  <Text variant="label" tone="muted" className="text-xs font-semibold uppercase tracking-wide">
                    Address
                  </Text>
                  <AddressMethodSelector
                    value={form.addressParts}
                    onChange={(addressParts) => setForm({ ...form, addressParts })}
                    coordinates={form.coordinates}
                    onCoordinatesChange={(coordinates) =>
                      setForm({ ...form, coordinates })
                    }
                    disabled={saving}
                  />
                </View>

                {!addressComplete ? (
                  <View className="rounded-xl border border-warning/30 bg-warning/5 px-3 py-2.5">
                    <Text variant="small" tone="warning">
                      Complete the address and select a region within Mindanao.
                    </Text>
                  </View>
                ) : null}

                {error ? (
                  <View className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2.5">
                    <Text variant="small" tone="danger">
                      {error}
                    </Text>
                  </View>
                ) : null}

                <View className="mt-2 gap-3">
                  <Button
                    label="Save Changes"
                    variant="primary"
                    size="control"
                    fullWidth
                    loading={saving}
                    disabled={!canSave}
                    onPress={() => {
                      void onSave();
                    }}
                  />
                  <Button
                    label="Cancel"
                    variant="outline"
                    size="control"
                    fullWidth
                    className="bg-transparent"
                    disabled={saving}
                    onPress={cancelEditing}
                  />
                </View>
              </View>
            ) : (
              <>
                <Card className="mt-4 rounded-2xl border border-border/80 p-5">
                  <Text variant="label" tone="muted" className="mb-1">
                    CONTACT INFORMATION
                  </Text>
                  <InfoRow
                    icon={<Phone size={16} color={colors.textSecondary} />}
                    label="Contact number"
                    value={customer.contactNumber || "—"}
                  />
                  <View className="h-px bg-border/60" />
                  <InfoRow
                    icon={<UserRound size={16} color={colors.textSecondary} />}
                    label="Gender"
                    value={customer.gender || "—"}
                  />
                  <View className="h-px bg-border/60" />
                  <InfoRow
                    icon={<MapPin size={16} color={colors.textSecondary} />}
                    label="Address"
                    value={formatAddress(customer.addressParts) || customer.address || "—"}
                  />
                </Card>

                <View className="mt-4 flex-row gap-3">
                  <Card className="flex-1 rounded-2xl border border-border/80 p-4">
                    <View className="mb-2 h-7 w-7 items-center justify-center rounded-full bg-card border border-border">
                      <UserRound size={14} color={colors.primary} />
                    </View>
                    <Text variant="small" tone="muted">
                      Total Bookings
                    </Text>
                    <Text className="mt-1 text-[22px] font-bold text-foreground">
                      {customer.totalBookings}
                    </Text>
                  </Card>
                  <Card className="flex-1 rounded-2xl border border-border/80 p-4">
                    <View className="mb-2 h-7 w-7 items-center justify-center rounded-full bg-card border border-border">
                      <Receipt size={14} color={colors.textSecondary} />
                    </View>
                    <Text variant="small" tone="muted">
                      Total Purchases
                    </Text>
                    <Text className="mt-1 text-[22px] font-bold text-foreground" numberOfLines={1}>
                      {formatCurrency(customer.totalPurchases)}
                    </Text>
                  </Card>
                </View>

                {customer.notes ? (
                  <Card className="mt-4 rounded-2xl border border-border/80 p-5">
                    <Text variant="label" tone="muted">
                      NOTES
                    </Text>
                    <Text className="mt-2 leading-relaxed">{customer.notes}</Text>
                  </Card>
                ) : null}
              </>
            )}
          </>
        ) : null}

        <BottomSheet
          visible={genderOpen}
          onClose={() => setGenderOpen(false)}
          title="Gender"
          description="Select the customer's gender."
        >
          <View className="pt-1">
            {[
              { label: "Not specified", value: "" },
              { label: "Male", value: "Male" },
              { label: "Female", value: "Female" },
              { label: "Other", value: "Other" },
            ].map((option) => (
              <BottomSheetOption
                key={option.label}
                label={option.label}
                selected={form.gender === option.value}
                onPress={() => {
                  setForm({ ...form, gender: option.value });
                  setGenderOpen(false);
                }}
              />
            ))}
          </View>
        </BottomSheet>
      </ScrollView>
    </SafeAreaView>
  );
}
