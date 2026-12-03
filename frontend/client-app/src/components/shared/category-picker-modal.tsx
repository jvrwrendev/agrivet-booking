import React from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Check, X } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { colors } from "@/theme";
import { cn } from "@/lib/utils";

interface CategoryPickerModalProps {
  visible: boolean;
  categories: string[];
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  title?: string;
}

export function CategoryPickerModal({
  visible,
  categories,
  value,
  onChange,
  onClose,
  title = "Select Category",
}: CategoryPickerModalProps) {
  const options = ["all", ...categories];

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        className="flex-1 justify-end bg-black/40"
      >
        <Pressable
          onPress={() => {}}
          className="max-h-[70%] rounded-t-3xl border-t border-border bg-card px-5 pb-8 pt-4"
        >
          <View className="mb-4 flex-row items-center justify-between">
            <View>
              <Text variant="h3" weight="semibold">
                {title}
              </Text>
              <Text variant="small" tone="muted" className="mt-0.5">
                Choose a category to filter products
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close category picker"
              className="h-10 w-10 items-center justify-center rounded-full bg-secondary/60 active:bg-secondary"
            >
              <X size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View className="gap-2 pb-2">
              {options.map((opt) => {
                const active = opt === value;
                const label = opt === "all" ? "All Categories" : opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      onChange(opt);
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Select ${label}`}
                    className={cn(
                      "flex-row items-center justify-between rounded-xl border px-4 py-3.5 active:opacity-80",
                      active
                        ? "border-primary/30 bg-primary-light/50"
                        : "border-border bg-transparent"
                    )}
                  >
                    <Text
                      weight={active ? "semibold" : "medium"}
                      className={active ? "text-primary" : "text-foreground"}
                    >
                      {label}
                    </Text>
                    {active ? <Check size={18} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
