import React from "react";
import { Pressable, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { BrandLogo } from "@/components/shared/brand-logo";
import { colors } from "@/theme";

export interface WizardStep<T extends string> {
  key: T;
  label: string;
}

interface WizardHeaderProps<T extends string> {
  title: string;
  steps: WizardStep<T>[];
  activeStep: T;
  onBack: () => void;
}

export function WizardHeader<T extends string>({
  title,
  steps,
  activeStep,
  onBack,
}: WizardHeaderProps<T>) {
  const stepIndex = steps.findIndex((step) => step.key === activeStep);

  return (
    <View className="border-b border-border bg-card px-6 pb-4 pt-4">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-12 w-12 items-center justify-center rounded-full border border-border bg-card active:bg-primary-light"
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <Text variant="h3" weight="semibold">
          {title}
        </Text>
        <BrandLogo size={32} />
      </View>

      <View className="mt-4 flex-row items-center gap-2">
        {steps.map((step, index) => (
          <View key={step.key} className="flex-1 items-center">
            <View
              className={`h-1.5 w-full rounded-full ${
                index <= stepIndex ? "bg-primary" : "bg-border"
              }`}
            />
            <Text
              variant="small"
              tone={index <= stepIndex ? "primary" : "muted"}
              className="mt-1.5"
            >
              {step.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
