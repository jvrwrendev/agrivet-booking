import React from "react";
import { View } from "react-native";
import { BottomSheet, BottomSheetOption } from "@/components/shared/bottom-sheet";
import { Button } from "@/components/ui/button";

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
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      description="Choose a category to filter products."
      footer={
        <Button
          label="Done"
          size="control"
          fullWidth
          onPress={onClose}
        />
      }
    >
      <View className="pt-1">
        {options.map((opt) => {
          const label = opt === "all" ? "All Categories" : opt;
          return (
            <BottomSheetOption
              key={opt}
              label={label}
              selected={opt === value}
              onPress={() => {
                onChange(opt);
                onClose();
              }}
            />
          );
        })}
      </View>
    </BottomSheet>
  );
}
