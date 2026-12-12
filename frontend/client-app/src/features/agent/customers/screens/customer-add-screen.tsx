import { colors, radius } from "@/theme";
import React, { useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type TextInputInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, ChevronDown, Phone, UserRound } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { createCustomerForAgent } from "@/services/customer.service";
import { ApiError } from "@/lib/api-client";
import { isMindanaoRegion } from "@/lib/psgc-api";
import type { AddressParts, Coordinates } from "@/types/auth";
import { AddressMethodSelector } from "@/components/shared/address-method-selector";
import { ScreenHeader } from "@/components/shared/screen-header";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";
import { BottomSheet, BottomSheetOption } from "@/components/shared/bottom-sheet";
import type { AgentStackParamList } from "@/app/navigation/types";

const MUTED_ICON = colors.textSecondary;
const CONTACT_PATTERN = /^[0-9+()\-\s]{7,30}$/;

const EMPTY_ADDRESS: AddressParts = {
  street: "",
  purok: "",
  barangay: { code: "", name: "" },
  city: { code: "", name: "" },
  province: { code: "", name: "" },
  region: { code: "", name: "" },
};

function validateContactNumber(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Contact number is required.";
  if (!CONTACT_PATTERN.test(trimmed)) {
    return "Enter a valid contact number.";
  }
  return undefined;
}

export function CustomerAddScreen() {
  const { user } = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<AgentStackParamList>>();

  const [fullName, setFullName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [gender, setGender] = useState<string>("");
  const [genderOpen, setGenderOpen] = useState(false);
  const [addressParts, setAddressParts] = useState<AddressParts>(EMPTY_ADDRESS);
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState(false);

  const contactRef = useRef<TextInputInstance>(null);
  const successHandledRef = useRef(false);

  const fullNameError =
    submitted && !fullName.trim() ? "Full name is required." : undefined;
  const contactError = submitted
    ? validateContactNumber(contactNumber)
    : undefined;

  const addressComplete =
    Boolean(addressParts.street.trim()) &&
    Boolean(addressParts.purok.trim()) &&
    Boolean(addressParts.barangay.name.trim()) &&
    Boolean(addressParts.city.name.trim()) &&
    Boolean(addressParts.province.name.trim()) &&
    Boolean(addressParts.region.name.trim()) &&
    isMindanaoRegion(addressParts.region);

  const addressError =
    submitted && !addressComplete
      ? "Complete the address and select a region within Mindanao."
      : undefined;

  const canSubmit =
    Boolean(fullName.trim()) &&
    validateContactNumber(contactNumber) === undefined &&
    addressComplete &&
    !submitting;

  const onSubmit = async () => {
    if (submitting) return;
    Keyboard.dismiss();
    setSubmitted(true);
    setError(null);

    if (!canSubmit) {
      return;
    }

    successHandledRef.current = false;
    setSubmitting(true);
    try {
      await createCustomerForAgent(
        {
          fullName: fullName.trim(),
          contactNumber: contactNumber.trim(),
          gender: gender || undefined,
          addressParts: {
            ...addressParts,
            street: addressParts.street.trim(),
            purok: addressParts.purok.trim(),
          },
          coordinates,
        },
        user?.agentId ?? "",
        user?.fullName ?? "Agent"
      );
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to add customer. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onSuccessComplete = () => {
    if (successHandledRef.current) return;
    successHandledRef.current = true;
    setSuccess(false);
    navigation.goBack();
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 24,
            paddingVertical: 24,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View className="w-full self-center" style={{ maxWidth: 420 }}>
            <ScreenHeader
              title="Add Customer"
              subtitle="Enter the customer's details below."
              bleedX={24}
              bleedTop={24}
            />

            <View className="mt-6">
              <View className="gap-5">
                <Input
                  size="control"
                  label="Full name"
                  value={fullName}
                  onChangeText={setFullName}
                  error={fullNameError}
                  placeholder="Juan Dela Cruz"
                  leftIcon={<UserRound size={18} color={MUTED_ICON} />}
                  returnKeyType="next"
                  onSubmitEditing={() => contactRef.current?.focus()}
                />

                <Input
                  inputRef={contactRef}
                  size="control"
                  label="Contact number"
                  value={contactNumber}
                  onChangeText={setContactNumber}
                  error={contactError}
                  keyboardType="phone-pad"
                  placeholder="+63 900 000 0000"
                  leftIcon={<Phone size={18} color={MUTED_ICON} />}
                  returnKeyType="done"
                />

                <View>
                  <Text variant="label" tone="muted" className="mb-3">
                    ADDRESS
                  </Text>
                  <AddressMethodSelector
                    value={addressParts}
                    onChange={setAddressParts}
                    coordinates={coordinates}
                    onCoordinatesChange={setCoordinates}
                    disabled={submitting}
                  />
                  {addressError ? (
                    <Text variant="small" tone="danger" className="mt-2">
                      {addressError}
                    </Text>
                  ) : null}
                </View>

                <View>
                  <Text variant="label" tone="muted" className="mb-2">
                    GENDER (OPTIONAL)
                  </Text>
                  <Pressable
                    onPress={() => {
                      if (!submitting) setGenderOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Select gender"
                    disabled={submitting}
                    style={{ borderRadius: radius.control }}
                    className={`h-control flex-row items-center justify-between border bg-card px-3 ${
                      submitting ? "opacity-60" : ""
                    } border-field hover:border-field-hover active:border-field-focus`}
                  >
                    <Text
                      tone={gender ? "default" : "muted"}
                      className="flex-1 pr-2 text-[15px]"
                      numberOfLines={1}
                    >
                      {gender || "Select gender"}
                    </Text>
                    <ChevronDown size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>

                {error ? (
                  <View className="flex-row items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
                    <AlertCircle
                      size={14}
                      color={colors.error}
                      style={{ marginTop: 2 }}
                    />
                    <Text variant="small" tone="danger" className="flex-1">
                      {error}
                    </Text>
                  </View>
                ) : null}

                <Button
                  size="control"
                  label="Save Customer"
                  className="bg-primary disabled:bg-primary/40"
                  textClassName="text-white"
                  onPress={() => {
                    void onSubmit();
                  }}
                  loading={submitting}
                  disabled={submitting}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheet
        visible={genderOpen}
        onClose={() => setGenderOpen(false)}
        title="Gender"
        description="Select the customer's gender."
        fullScreen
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
              selected={gender === option.value}
              onPress={() => {
                setGender(option.value);
                setGenderOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>

      <LoadingOverlay
        visible={submitting || success}
        message={submitting ? "Adding customer..." : "Customer added"}
        success={success}
        successMessage="Customer added"
        onSuccessComplete={onSuccessComplete}
      />
    </SafeAreaView>
  );
}
