import React from "react";
import { Pressable, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { BrandLogo } from "@/components/shared/brand-logo";
import { colors } from "@/theme";
import { cn } from "@/lib/utils";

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
    <View className="border-b border-transparent bg-transparent px-4 pb-3 pt-3">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-full border border-border bg-transparent active:bg-secondary"
        >
          <ArrowLeft size={18} color={colors.text} />
        </Pressable>
        <Text variant="h3" weight="semibold" className="flex-1 text-center" numberOfLines={1}>
          {title}
        </Text>
        <View className="h-10 w-10 items-center justify-center">
          <BrandLogo size={28} />
        </View>
      </View>

      <View className="mt-3 flex-row items-start">
        {steps.map((step, index) => {
          const completed = index < stepIndex;
          const active = index === stepIndex;
          return (
            <View key={step.key} className="flex-1 items-center px-0.5">
              <View className="w-full flex-row items-center">
                <View
                  className={cn(
                    "h-[3px] flex-1 rounded-full",
                    index === 0 ? "bg-transparent" : completed || active ? "bg-primary" : "bg-border"
                  )}
                />
                <View
                  className={cn(
                    "h-6 w-6 items-center justify-center rounded-full border",
                    completed || active
                      ? "border-primary bg-primary"
                      : "border-border bg-secondary"
                  )}
                >
                  <Text
                    className={cn(
                      "text-[11px] font-semibold",
                      completed || active ? "text-white" : "text-muted-foreground"
                    )}
                  >
                    {index + 1}
                  </Text>
                </View>
                <View
                  className={cn(
                    "h-[3px] flex-1 rounded-full",
                    index === steps.length - 1 ? "bg-transparent" : completed ? "bg-primary" : "bg-border"
                  )}
                />
              </View>
              <Text
                variant="small"
                className={cn(
                  "mt-1.5 text-center text-[11px]",
                  active ? "font-semibold text-primary" : completed ? "font-medium text-primary/80" : "text-muted-foreground"
                )}
                numberOfLines={2}
              >
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
