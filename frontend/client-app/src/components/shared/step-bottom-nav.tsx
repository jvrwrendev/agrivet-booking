import React from "react";
import { View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { colors } from "@/theme";
import { cn } from "@/lib/utils";

interface StepBottomNavProps {
  onBack: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  continueLoading?: boolean;
  backDisabled?: boolean;
  error?: string | null;
  className?: string;
}

export function StepBottomNav({
  onBack,
  onContinue,
  continueLabel = "Continue",
  continueDisabled = false,
  continueLoading = false,
  backDisabled = false,
  error,
  className,
}: StepBottomNavProps) {
  return (
    <View className={cn("border-t border-border bg-transparent px-4 py-3", className)}>
      {error ? (
        <View className="mb-3 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
          <Text variant="small" tone="danger">
            {error}
          </Text>
        </View>
      ) : null}
      <View className="flex-row gap-3">
        <Button
          variant="outline"
          size="control"
          className="flex-[3] bg-transparent"
          fullWidth
          onPress={onBack}
          disabled={backDisabled || continueLoading}
          accessibilityLabel="Back"
        >
          <ChevronLeft size={20} color={colors.text} />
        </Button>
        <Button
          label={continueLabel}
          variant="primary"
          size="control"
          className="flex-[7]"
          fullWidth
          onPress={onContinue}
          disabled={continueDisabled || continueLoading}
          loading={continueLoading}
        />
      </View>
    </View>
  );
}
